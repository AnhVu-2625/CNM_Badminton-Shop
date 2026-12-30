<?php

namespace App\Modules\ProductApprovals\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class ApprovalFlow
{
    public function __construct(private ProductProposal $products) {}

    public function submit(User $actor, array $input, ?int $retry = null): ProductApprovalRequest
    {
        abort_unless($actor->status === 'active' && $actor->hasPermission('manage_products') && $actor->hasRole('EMPLOYEE') && ! $actor->hasRole('ADMIN'), 403, 'Chỉ nhân viên được gửi yêu cầu.');

        return DB::transaction(function () use ($actor, $input, $retry) {
            $row = new ProductApprovalRequest;
            if ($retry) {
                $row = ProductApprovalRequest::lockForUpdate()->findOrFail($retry);
                abort_unless($actor->id === $row->submitted_by, 403);
                abort_unless($row->status === 'rejected', 422, 'Chỉ được gửi lại yêu cầu đã bị từ chối.');
                $input['type'] = $row->type;
                $input['product_id'] = $row->product_id;
            }
            $data = validator($input, [
                'type' => 'required|in:create,update,delete',
                'product_id' => 'required_unless:type,create|prohibited_if:type,create|nullable|integer|min:1',
                'reason' => 'required|string|max:2000',
                'proposed_data' => 'present|array',
            ], ['reason.required' => 'Vui lòng nhập lý do đề xuất.', 'product_id.required_unless' => 'Cần chọn sản phẩm.'])->validate();
            $id = $data['product_id'] ?? null;
            $old = $id ? $this->products->snapshot($id) : null;
            $proposed = $this->products->prepare($data['type'], $id, $old, $data['proposed_data'] ?? []);
            $row->fill(['product_id' => $id, 'type' => $data['type'], 'submitted_by' => $actor->id, 'submitted_at' => now(),
                'reason' => $data['reason'], 'status' => 'pending', 'old_data' => $old, 'proposed_data' => $proposed,
                'reviewed_by' => null, 'reviewed_at' => null])->save();
            $row->histories()->create(['actor_id' => $actor->id, 'action' => $retry ? 'resubmitted' : 'submitted',
                'note' => $row->reason, 'payload' => ['old_data' => $old, 'proposed_data' => $proposed]]);

            return $row;
        });
    }

    public function decide(User $actor, int $id, string $action, ?string $note): ProductApprovalRequest
    {
        try {
            return DB::transaction(function () use ($actor, $id, $action, $note) {
                $row = ProductApprovalRequest::lockForUpdate()->findOrFail($id);
                if ($action === 'cancelled') {
                    abort_unless($actor->hasRole('EMPLOYEE') && $actor->id === $row->submitted_by, 403);
                } else {
                    abort_unless($actor->hasRole('ADMIN') && $row->submitted_by !== $actor->id, 403);
                }
                abort_unless($row->status === 'pending', 422, 'Yêu cầu không còn chờ duyệt.');
                if ($action === 'approved') {
                    // Pending requests created before the TV2 workflow keep their original contract.
                    if (! array_key_exists('category_name', $row->proposed_data ?? [])) {
                        return app(ApprovalWorkflow::class)->decide($id, $actor, $action, $note);
                    }
                    $this->products->apply($row, $actor->id);
                }
                if ($action !== 'cancelled') {
                    $row->reviewed_at = now();
                    $row->reviewed_by = $actor->id;
                }
                $row->status = $action;
                $row->save();
                $row->histories()->create(['actor_id' => $actor->id, 'action' => $action, 'note' => $note]);

                return $row->load(['product', 'submitter:id,name', 'reviewer:id,name']);
            });
        } catch (UniqueConstraintViolationException $e) {
            abort(409,'SKU hoặc đường dẫn sản phẩm đã được sử dụng. Hãy kiểm tra lại.');
        }
    }
}
