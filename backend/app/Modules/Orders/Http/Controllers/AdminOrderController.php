<?php

namespace App\Modules\Orders\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Http\Requests\ListOrdersRequest;
use App\Modules\Orders\Http\Requests\MoveOrderRequest;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderAccess;
use App\Modules\Orders\Services\OrderPresenter;
use App\Modules\Orders\Services\OrderWorkflow;
use App\Modules\Orders\Services\UnpaidOrders;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Order processing for admins and employees. The route checks the role, OrderAccess checks permission and assignment. */
class AdminOrderController extends Controller
{
    public function __construct(private OrderWorkflow $workflow, private OrderPresenter $presenter, private OrderAccess $access, private UnpaidOrders $unpaid) {}

    public function index(ListOrdersRequest $request): JsonResponse
    {
        $staff = $this->staffUser($request);
        $this->unpaid->expire();
        $matching = $request->search($this->access->visibleTo($staff));
        $page = $request->narrow(clone $matching)->with(['items', 'assignee:id,name,deleted_at'])
            ->orderByDesc('id')->paginate($request->integer('per_page', 15));

        return response()->json([
            ...$page->through(fn (Order $order) => $this->presenter->forStaff($order, $staff))->toArray(),
            // Tab badges follow the search box and dates, not the selected tab.
            'counts' => [
                ...(clone $matching)->toBase()->groupBy('status')->selectRaw('status, count(*) as amount')->pluck('amount', 'status')->map(fn ($amount) => (int) $amount)->all(),
                ...collect(ListOrdersRequest::QUEUES)->mapWithKeys(fn ($queue) => [
                    $queue => ListOrdersRequest::queue(clone $matching, $queue, $staff->id)->count(),
                ])->all(),
            ],
            // The cards above the list ignore every filter.
            'summary' => [
                'today' => $this->access->visibleTo($staff)->where('created_at', '>=', ListOrdersRequest::shopDay(now('Asia/Ho_Chi_Minh')->toDateString()))->count(),
                'to_confirm' => ListOrdersRequest::queue($this->access->visibleTo($staff), 'to_confirm', $staff->id)->count(),
                'shipping' => $this->access->visibleTo($staff)->where('status', 'shipping')->count(),
                'completed' => $this->access->visibleTo($staff)->where('status', 'completed')->count(),
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $staff = $this->staffUser($request);
        $order = Order::find((int) $id);
        abort_unless($order, 404, 'Không tìm thấy đơn hàng.');
        $this->access->requireOrder($staff, $order);

        return $this->respond($this->unpaid->refresh($order), $staff);
    }

    public function updateStatus(MoveOrderRequest $request, string $id): JsonResponse
    {
        $staff = $this->staffUser($request);
        $order = $this->workflow->move((int) $id, $staff, $request->validated('status'), $request->validated());

        return $this->respond($order, $staff, "Đơn {$order->code}: {$this->workflow->label($order)}.");
    }

    public function assign(Request $request, string $id): JsonResponse
    {
        $staff = $this->staffUser($request);
        $data = $request->validate(['user_id' => 'present|nullable|integer|min:1']);
        $order = $this->workflow->assign((int) $id, $staff, $data['user_id'] === null ? null : (int) $data['user_id']);

        return $this->respond($order, $staff, 'Đã cập nhật người phụ trách.');
    }

    public function answerCancelRequest(Request $request, string $id): JsonResponse
    {
        $staff = $this->staffUser($request);
        $data = $request->validate(
            ['approve' => 'required|boolean', 'note' => 'required_if:approve,false,0|nullable|string|max:500'],
            ['note.required_if' => 'Nhập lý do từ chối, khách sẽ thấy lý do này.'],
        );
        $order = $this->workflow->answerCancelRequest((int) $id, $staff, $request->boolean('approve'), $data['note'] ?? null);

        return $this->respond($order, $staff, $request->boolean('approve') ? 'Đã đồng ý hủy đơn.' : 'Đã từ chối yêu cầu hủy.');
    }

    public function confirmTransfer(Request $request, string $id): JsonResponse
    {
        $staff = $this->staffUser($request);
        $data = $request->validate(['note' => 'nullable|string|max:500']);
        $order = $this->workflow->confirmTransfer((int) $id, $staff, $data['note'] ?? null);

        return $this->respond($order, $staff, "Đơn {$order->code}: đã ghi nhận tiền chuyển khoản.");
    }

    /** The admin sent a bank transfer back by hand. Card refunds go through Stripe (M05). */
    public function refundTransfer(Request $request, string $id): JsonResponse
    {
        $staff = $this->staffUser($request);
        $this->access->requireAdmin($staff);
        $data = $request->validate(['note' => 'nullable|string|max:500']);
        $order = $this->workflow->refundTransfer((int) $id, $staff, $data['note'] ?? null);

        return $this->respond($order, $staff, "Đơn {$order->code}: đã ghi nhận hoàn tiền.");
    }

    public function staff(Request $request): JsonResponse
    {
        $this->access->requireAdmin($request->user());

        return response()->json(['data' => $this->access->staff()->orderBy('name')->get(['id', 'name'])]);
    }

    private function staffUser(Request $request): User
    {
        $this->access->requireStaff($request->user());

        return $request->user();
    }

    private function respond(Order $order, User $staff, ?string $message = null): JsonResponse
    {
        return response()->json([
            'data' => $this->presenter->forStaff($order->load([...OrderPresenter::DETAILS, 'assignee:id,name,deleted_at']), $staff),
            ...($message ? ['message' => $message] : []),
        ]);
    }
}
