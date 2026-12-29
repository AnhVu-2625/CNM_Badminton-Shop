<?php

namespace App\Modules\ProductApprovals\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use App\Modules\ProductApprovals\Services\ApprovalWorkflow;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ProductApprovalController extends Controller
{
    public function __construct(private ApprovalWorkflow $workflow) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'status' => 'nullable|in:pending,approved,rejected,cancelled', 'type' => 'nullable|in:create,update,delete',
            'q' => 'nullable|string|max:255', 'per_page' => 'sometimes|integer|between:1,50',
        ]);
        $query = ProductApprovalRequest::query();
        if (! $request->user()->hasRole('ADMIN')) {
            $query->where('submitted_by', $request->user()->id);
        }
        $pending = (clone $query)->where('status', 'pending')->count();
        $query->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['type'] ?? null, fn ($q, $type) => $q->where('type', $type))
            ->when($filters['q'] ?? null, function ($q, $term) {
                $term = '%'.mb_strtolower(trim($term)).'%';
                $q->where(fn ($nested) => $nested->whereHas('product', fn ($p) => $p->whereRaw('lower(name) like ?', [$term])->orWhereRaw('lower(sku) like ?', [$term]))
                    ->orWhereRaw('lower(cast(proposed_data as text)) like ?', [$term]));
            });
        $page = $query->with(['product:id,name,sku,status', 'submitter:id,name', 'reviewer:id,name'])
            ->orderByDesc('id')->paginate($filters['per_page'] ?? 15);

        return response()->json($page->toArray() + ['summary' => ['pending' => $pending]]);
    }

    public function show(Request $request, int $id)
    {
        $proposal = ProductApprovalRequest::with(['product.variants.inventory', 'product.images', 'submitter:id,name', 'reviewer:id,name', 'histories.actor:id,name'])->findOrFail($id);
        abort_unless($request->user()->hasRole('ADMIN') || $proposal->submitted_by === $request->user()->id, 403);

        return response()->json(['data' => $proposal]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'type' => 'required|in:create,update,delete', 'product_id' => 'required_if:type,update,delete|nullable|integer|exists:products,id',
            'proposed_data' => 'present|array', 'reason' => 'nullable|string|max:1000',
        ]);
        $proposal = $this->workflow->submit($request->user(), $data['type'], $data['proposed_data'], $data['product_id'] ?? null, $data['reason'] ?? null);

        return response()->json(['data' => $proposal, 'message' => 'Đã gửi yêu cầu phê duyệt.'], 201);
    }

    public function approve(Request $request, int $id)
    {
        abort_unless($request->user()->hasRole('ADMIN'), 403);
        $data = $request->validate(['note' => 'nullable|string|max:1000']);
        try {
            $proposal = $this->workflow->decide($id, $request->user(), 'approved', $data['note'] ?? null);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['proposed_data' => 'SKU hoặc đường dẫn đã được sử dụng. Hãy gửi đề xuất mới.']);
        }

        return response()->json(['data' => $proposal, 'message' => 'Đã duyệt sản phẩm. Tồn kho chỉ được thay đổi tại chức năng quản lý kho.']);
    }

    public function reject(Request $request, int $id)
    {
        abort_unless($request->user()->hasRole('ADMIN'), 403);
        $data = $request->validate(['reason' => 'required|string|max:1000']);
        $proposal = $this->workflow->decide($id, $request->user(), 'rejected', $data['reason']);

        return response()->json(['data' => $proposal, 'message' => 'Đã từ chối yêu cầu.']);
    }

    public function cancel(Request $request, int $id)
    {
        return response()->json(['data' => $this->workflow->cancel($id, $request->user()), 'message' => 'Đã hủy yêu cầu.']);
    }
}
