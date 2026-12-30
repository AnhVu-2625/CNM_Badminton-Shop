<?php

namespace App\Modules\ProductApprovals\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use App\Modules\ProductApprovals\Services\ApprovalFlow;
use Illuminate\Http\Request;

class ProductApprovalController extends Controller
{
    public function __construct(private ApprovalFlow $flow) {}

    public function index(Request $request)
    {
        $filters = $request->validate(['status' => 'nullable|in:pending,approved,rejected,cancelled', 'type' => 'nullable|in:create,update,delete', 'submitted_by' => 'nullable|integer', 'q' => 'nullable|string|max:255', 'per_page' => 'sometimes|integer|between:1,50']);
        $user = $request->user();
        $admin = $user->hasRole('ADMIN');
        $q = ProductApprovalRequest::with(['product:id,name,sku,status', 'submitter:id,name', 'reviewer:id,name', 'feedback'])
            ->orderByDesc('submitted_at')->orderByDesc('id');
        if (! $admin) {
            $q->where('submitted_by', $user->id);
        }
        foreach (['status', 'type', 'submitted_by'] as $field) {
            if (isset($filters[$field])) {
                $q->where($field, $filters[$field]);
            }
        }
        if (($s = $filters['q'] ?? '') !== '') {
            $q->where(function ($w) use ($s) {
                $like = "%$s%";
                $w->whereRaw("proposed_data->>'name' ilike ? or proposed_data->>'sku' ilike ? or old_data->>'name' ilike ?", [$like, $like, $like])
                    ->orWhere('reason', 'ilike', $like)->orWhereHas('submitter', fn ($u) => $u->where('name', 'ilike', $like));
                if (preg_match('/^(?:YC-)?0*(\d{1,15})$/i', $s, $m)) {
                    $w->orWhere('id', (int) $m[1]);
                }
            });
        }
        $pending = ProductApprovalRequest::where('status', 'pending')->when(! $admin, fn ($query) => $query->where('submitted_by', $user->id))->count();
        $result = $q->paginate(max(1, min($request->integer('per_page', 15), 50)))->toArray();
        $result['summary'] = ['pending' => $pending];
        if ($admin) {
            $result['submitters'] = User::whereIn('id', ProductApprovalRequest::select('submitted_by'))->orderBy('name')->get(['id', 'name']);
        }

        return response()->json($result);
    }

    public function show(Request $request, $id)
    {
        $row = ProductApprovalRequest::findOrFail($id);
        abort_unless($request->user()->hasRole('ADMIN') || $request->user()->id === $row->submitted_by, 403);

        return response()->json(['data' => $row->load(['product.variants.inventory', 'submitter:id,name', 'reviewer:id,name', 'histories.actor:id,name', 'feedback'])]);
    }

    public function store(Request $request)
    {
        return response()->json(['data' => $this->flow->submit($request->user(), $request->all()), 'message' => 'Đã gửi yêu cầu phê duyệt.'], 201);
    }

    public function resubmit(Request $request, $id)
    {
        return response()->json(['data' => $this->flow->submit($request->user(), $request->all(), $id), 'message' => 'Đã gửi lại yêu cầu.']);
    }

    public function approve(Request $request, $id)
    {
        $data = $request->validate(['note' => 'nullable|string|max:1000']);

        return response()->json(['data' => $this->flow->decide($request->user(), $id, 'approved', $data['note'] ?? null), 'message' => 'Đã duyệt yêu cầu.']);
    }

    public function reject(Request $request, $id)
    {
        $data = $request->validate(['reason' => 'required|string|max:1000'], ['reason.required' => 'Vui lòng nhập lý do từ chối.']);

        return response()->json(['data' => $this->flow->decide($request->user(), $id, 'rejected', $data['reason']), 'message' => 'Đã từ chối yêu cầu.']);
    }

    public function cancel(Request $request, $id)
    {
        return response()->json(['data' => $this->flow->decide($request->user(),$id,'cancelled',null), 'message' => 'Đã hủy yêu cầu.']);
    }
}
