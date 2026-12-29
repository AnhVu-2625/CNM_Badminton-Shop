<?php

namespace App\Modules\Orders\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Orders\Http\Requests\ListOrdersRequest;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderAccess;
use App\Modules\Orders\Services\OrderPresenter;
use App\Modules\Orders\Services\OrderWorkflow;
use App\Modules\Orders\Services\UnpaidOrders;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A customer's own orders. Someone else's order looks like one that does not exist. */
class OrderController extends Controller
{
    public function __construct(private OrderWorkflow $workflow, private OrderPresenter $presenter, private OrderAccess $access, private UnpaidOrders $unpaid) {}

    public function index(ListOrdersRequest $request): JsonResponse
    {
        $this->access->requireActive($request->user());
        $this->unpaid->expire();
        $orders = Order::with('items.product.category:id,name,slug')->where('user_id', $request->user()->id)
            ->when($request->validated('status'), fn ($query, $status) => $query->where('status', $status))
            ->orderByDesc('id')->paginate($request->integer('per_page', 10));

        return response()->json($orders->through(fn (Order $order) => $this->presenter->forCustomer($order)));
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $this->access->requireActive($request->user());
        $order = Order::where('user_id', $request->user()->id)->find((int) $id);
        abort_unless($order, 404, 'Không tìm thấy đơn hàng.');

        return $this->respond($this->unpaid->refresh($order));
    }

    public function cancel(Request $request, string $id): JsonResponse
    {
        $this->access->requireActive($request->user());
        $data = $request->validate(['reason' => 'nullable|string|max:500'], ['reason.max' => 'Lý do tối đa 500 ký tự.']);
        $order = $this->workflow->cancelByCustomer((int) $id, $request->user(), $data['reason'] ?? null);

        return $this->respond($order, $order->status === 'cancelled' ? 'Đã hủy đơn hàng.' : 'Đã gửi yêu cầu hủy. Shop sẽ phản hồi sớm.');
    }

    private function respond(Order $order, ?string $message = null): JsonResponse
    {
        return response()->json([
            'data' => $this->presenter->forCustomer($order->load(OrderPresenter::DETAILS)),
            ...($message ? ['message' => $message] : []),
        ]);
    }
}
