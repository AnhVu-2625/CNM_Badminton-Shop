<?php

namespace App\Modules\ProductApprovals\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Services\VariantSync;
use App\Modules\ProductApprovals\Models\ProductApprovalHistory;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductApprovalController extends Controller
{
    public function __construct(private VariantSync $variants) {}

    public function index(Request $request)
    {
        $user = $request->user();
        $visible = ProductApprovalRequest::query()->when(! $user->hasRole('ADMIN'), fn ($query) => $query->where('submitted_by', $user->id));
        $q = (clone $visible)->with(['product:id,name,sku,status,thumbnail,base_price,category_id', 'product.category:id,name,slug', 'submitter:id,name', 'reviewer:id,name'])
            ->when($request->query('type'), fn ($query, $type) => $query->where('type', $type))
            ->when($request->query('q'), fn ($query, $s) => $query->where(function ($w) use ($s) {
                $w->whereHas('product', fn ($p) => $p->withTrashed()->where(fn ($n) => $n->whereLike('name', "%$s%")->orWhereLike('sku', "%$s%")))
                    ->orWhereLike('proposed_data->name', "%$s%")->orWhereLike('proposed_data->sku', "%$s%");
                // "PD-0241" is how the page shows request 241.
                if (preg_match('/^(?:PD-)?0*([1-9]\d{0,8})$/i', trim($s), $code)) {
                    $w->orWhereKey((int) $code[1]);
                }
            }));
        $counts = (clone $q)->toBase()->groupBy('status')->selectRaw('status, count(*) as amount')->pluck('amount', 'status')->map(fn ($amount) => (int) $amount);
        $page = $q->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->orderByDesc('id')->paginate(max(1, min((int) $request->query('per_page', 15), 50)));
        $today = now('Asia/Ho_Chi_Minh')->startOfDay();

        return response()->json([
            ...$page->toArray(),
            'counts' => (object) $counts->all(),
            'summary' => [
                'pending' => (clone $visible)->where('status', 'pending')->count(),
                'today' => (clone $visible)->where('submitted_at', '>=', $today->clone()->utc())->count(),
                'rejected' => (clone $visible)->where('status', 'rejected')->count(),
                'approved_week' => (clone $visible)->where('status', 'approved')->where('reviewed_at', '>=', $today->clone()->startOfWeek()->utc())->count(),
            ],
        ]);
    }

    public function show($id)
    {
        $req = ProductApprovalRequest::with(['product.variants.inventory', 'submitter:id,name', 'reviewer:id,name', 'histories.actor:id,name'])->findOrFail($id);
        $this->authorizeView($req);

        return response()->json(['data' => $req]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'product_id' => 'nullable|exists:products,id',
            'type' => 'required|in:create,update,delete',
            'proposed_data' => 'required|array',
            'reason' => 'nullable|string',
        ]);
        $old = null;
        if ($data['type'] !== 'create' && ! empty($data['product_id'])) {
            $p = Product::with('variants.inventory')->find($data['product_id']);
            $old = $p?->toArray();
            if ($p) {
                $old['variants'] = $p->variants->toArray();
            }
        }
        $req = ProductApprovalRequest::create([
            'product_id' => $data['product_id'] ?? null, 'submitted_by' => $request->user()->id, 'type' => $data['type'],
            'status' => 'pending', 'old_data' => $old, 'proposed_data' => $data['proposed_data'], 'reason' => $data['reason'] ?? null, 'submitted_at' => now(),
        ]);
        ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'submitted', 'actor_id' => $request->user()->id, 'payload' => $data['proposed_data']]);

        return response()->json(['data' => $req, 'message' => 'Đã gửi yêu cầu phê duyệt.'], 201);
    }

    public function approve(Request $request, $id)
    {
        $this->ensureAdmin($request);
        $req = DB::transaction(function () use ($id, $request) {
            $req = $this->lockPending($id);
            $data = $req->proposed_data ?? [];
            $this->requireUsable($req, $data);
            if ($req->type === 'create') {
                $product = Product::create([
                    'category_id' => $data['category_id'], 'brand_id' => $data['brand_id'] ?? null, 'name' => $data['name'],
                    'slug' => $data['slug'] ?? Str::slug($data['name']).'-'.Str::lower(Str::random(5)), 'sku' => $data['sku'],
                    'short_description' => $data['short_description'] ?? null, 'description' => $data['description'] ?? null,
                    'base_price' => $data['base_price'] ?? 0, 'status' => $data['status'] ?? 'active', 'is_featured' => $data['is_featured'] ?? false,
                    'thumbnail' => $data['thumbnail'] ?? null, 'specs' => $data['specs'] ?? null, 'created_by' => $req->submitted_by,
                    'approved_by' => $request->user()->id, 'published_at' => now(),
                ]);
                $this->variants->apply($product, $data['variants'] ?? [], $request->user()->id);
                $req->product_id = $product->id;
            } elseif ($req->type === 'update') {
                $product = Product::findOrFail($req->product_id);
                $fields = collect($data)->only(['category_id', 'brand_id', 'name', 'sku', 'short_description', 'description', 'base_price', 'status', 'is_featured', 'thumbnail', 'specs'])->toArray();
                if (isset($data['name'])) {
                    $fields['slug'] = $data['slug'] ?? Str::slug($data['name']).'-'.Str::lower(Str::random(5));
                }
                $fields['approved_by'] = $request->user()->id;
                $product->update($fields);
                if (isset($data['variants'])) {
                    $this->variants->apply($product, $data['variants'], $request->user()->id);
                }
            } elseif ($req->type === 'delete') {
                $product = Product::findOrFail($req->product_id);
                $product->update(['status' => 'inactive', 'approved_by' => $request->user()->id]);
                $product->delete();
            }
            $req->update(['status' => 'approved', 'reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);
            ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'approved', 'actor_id' => $request->user()->id, 'note' => $request->input('note')]);

            return $req;
        });

        return response()->json(['message' => 'Đã phê duyệt yêu cầu.', 'data' => $req->fresh(['product', 'submitter', 'reviewer'])]);
    }

    public function reject(Request $request, $id)
    {
        $this->ensureAdmin($request);
        $data = $request->validate(['reason' => 'required|string|max:1000']);
        $req = DB::transaction(function () use ($id, $request, $data) {
            $req = $this->lockPending($id);
            $req->update(['status' => 'rejected', 'reviewed_by' => $request->user()->id, 'reviewed_at' => now(), 'reason' => $data['reason']]);
            ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'rejected', 'actor_id' => $request->user()->id, 'note' => $data['reason']]);

            return $req;
        });

        return response()->json(['message' => 'Đã từ chối yêu cầu.', 'data' => $req->fresh()]);
    }

    public function cancel(Request $request, $id)
    {
        $req = ProductApprovalRequest::findOrFail($id);
        $user = $request->user();
        if (! $user->hasRole('ADMIN') && $req->submitted_by !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        DB::transaction(function () use ($id, $user) {
            $req = $this->lockPending($id);
            $req->update(['status' => 'cancelled']);
            ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'cancelled', 'actor_id' => $user->id]);
        });

        return response()->json(['message' => 'Đã hủy yêu cầu.']);
    }

    /** Read under a lock, so two admins (or an admin and the sender) cannot both answer the same request. */
    private function lockPending($id): ProductApprovalRequest
    {
        $req = ProductApprovalRequest::whereKey($id)->lockForUpdate()->firstOrFail();
        abort_if($req->status !== 'pending', 422, 'Yêu cầu này đã được xử lý hoặc đã rút. Tải lại trang để xem kết quả.');

        return $req;
    }

    /** The shop may have changed since the request was sent. */
    private function requireUsable(ProductApprovalRequest $req, array $data): void
    {
        if ($req->type === 'create') {
            abort_if(blank($data['name'] ?? null) || blank($data['sku'] ?? null) || blank($data['category_id'] ?? null), 422, 'Yêu cầu thiếu tên, SKU hoặc danh mục. Hãy từ chối để nhân viên gửi lại.');
        } else {
            $product = Product::whereKey($req->product_id)->lockForUpdate()->first();
            abort_if(! $product, 422, 'Sản phẩm đã bị xóa. Hãy từ chối yêu cầu này.');
            $seen = $req->old_data['updated_at'] ?? null;
            abort_if($req->type === 'update' && $seen && ! $product->updated_at->isSameSecond(Carbon::parse($seen)), 409,
                'Sản phẩm đã được sửa sau khi gửi yêu cầu, duyệt sẽ ghi đè thay đổi đó. Hãy từ chối để nhân viên gửi lại.');
        }
        $skuTaken = isset($data['sku']) && Product::withTrashed()->where('sku', $data['sku'])->when($req->product_id, fn ($q, $id) => $q->whereKeyNot($id))->exists();
        foreach ($data['variants'] ?? [] as $variant) {
            $skuTaken = $skuTaken || ProductVariant::withTrashed()->where('sku', $variant['sku'] ?? '')->when($variant['id'] ?? null, fn ($q, $id) => $q->whereKeyNot($id))->exists();
        }
        abort_if($skuTaken, 422, 'Mã SKU trong yêu cầu đã được sản phẩm khác dùng. Hãy từ chối để nhân viên đổi mã.');
    }

    private function ensureAdmin(Request $request): void
    {
        abort_unless($request->user()?->hasRole('ADMIN'), 403, 'Chỉ Admin được phép thực hiện.');
    }

    private function authorizeView($req): void
    {
        $u = request()->user();
        if ($u->hasRole('ADMIN')) {
            return;
        }
        abort_unless($req->submitted_by === $u->id, 403);
    }
}
