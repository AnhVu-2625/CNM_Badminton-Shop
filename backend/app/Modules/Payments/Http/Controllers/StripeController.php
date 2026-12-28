<?php

namespace App\Modules\Payments\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Services\PaymentService;
use Illuminate\Http\Request;
use RuntimeException;
use Stripe\Exception\SignatureVerificationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use UnexpectedValueException;

class StripeController extends Controller
{
    public function createSession(Request $request, int $orderId, PaymentService $service)
    {
        $order = Order::with('items')->findOrFail($orderId);

        try {
            $result = $service->createStripeCheckoutSession($order, $request->user());
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json([
            'data' => [
                'payment_id' => $result['payment']->id,
                'session_id' => $result['session_id'],
                'checkout_url' => $result['checkout_url'],
                'amount' => $result['payment']->amount,
                'currency' => $result['payment']->currency,
            ],
            'message' => 'Khởi tạo phiên thanh toán Stripe thành công.',
        ], 201);
    }

    public function webhook(Request $request, PaymentService $service)
    {
        $sigHeader = (string) $request->header('Stripe-Signature', '');
        $payload = $request->getContent();

        try {
            $result = $service->handleStripeWebhook($payload, $sigHeader);
        } catch (SignatureVerificationException|UnexpectedValueException $e) {
            return response()->json(['message' => 'Chữ ký webhook Stripe không hợp lệ.'], 400);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json(['received' => true, 'data' => $result]);
    }

    public function orderStatus(Request $request, int $orderId)
    {
        $order = Order::with(['payments.events'])->findOrFail($orderId);
        $user = $request->user();

        $isAdminOrStaff = $user->hasRole(['ADMIN', 'EMPLOYEE']);
        if (! $isAdminOrStaff && (int) $order->user_id !== (int) $user->id) {
            return response()->json(['message' => 'Bạn không có quyền xem thanh toán của đơn hàng này.'], 403);
        }

        return response()->json([
            'data' => [
                'order_id' => $order->id,
                'order_code' => $order->code,
                'order_status' => $order->status,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'total' => $order->total,
                'latest_payment' => $order->payments->sortByDesc('id')->first(),
                'payments' => $order->payments->sortByDesc('id')->values(),
            ],
        ]);
    }

    public function adminIndex(Request $request)
    {
        $q = Payment::with(['order:id,code,customer_name,customer_phone,status,payment_status,payment_method,total'])
            ->orderByDesc('id');

        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($provider = $request->query('provider')) {
            $q->where('provider', $provider);
        }
        if ($search = trim((string) $request->query('q', ''))) {
            $lower = '%'.mb_strtolower($search).'%';
            $q->whereHas('order', function ($oq) use ($lower) {
                $oq->whereRaw('LOWER(code) LIKE ?', [$lower])
                    ->orWhereRaw('LOWER(customer_name) LIKE ?', [$lower]);
            });
        }

        return response()->json($q->paginate(min((int) $request->query('per_page', 20), 100)));
    }

    public function adminShow(int $id)
    {
        $payment = Payment::with(['order', 'events.actor:id,name'])->findOrFail($id);

        return response()->json(['data' => $payment]);
    }

    public function collectCod(Request $request, int $orderId, PaymentService $service)
    {
        $user = $request->user();
        if (! $user->hasRole('ADMIN')) {
            $hasPerm = $user->roles()->whereHas('permissions', fn ($q) => $q->where('name', 'manage_orders'))->exists();
            if (! $hasPerm) {
                return response()->json(['message' => 'Bạn chưa được cấp quyền xác nhận thu tiền đơn hàng.'], 403);
            }
        }

        $data = $request->validate(['note' => 'nullable|string|max:500']);
        $order = Order::findOrFail($orderId);
        $payment = $service->markCodCollected($order, $user, $data['note'] ?? null);

        return response()->json([
            'data' => $payment,
            'message' => 'Đã ghi nhận thu tiền COD thành công.',
        ]);
    }

    public function refund(Request $request, int $orderId, PaymentService $service)
    {
        if (! $request->user()?->hasRole('ADMIN')) {
            return response()->json(['message' => 'Chỉ quản trị viên mới có quyền hoàn tiền Stripe.'], 403);
        }

        $data = $request->validate([
            'reason' => 'required|string|max:500',
            'amount' => 'nullable|numeric|gt:0',
            'cancel_order' => 'sometimes|boolean',
        ]);

        $order = Order::findOrFail($orderId);

        try {
            $payment = $service->refundStripePayment(
                $order,
                $request->user(),
                $data['reason'],
                isset($data['amount']) ? (float) $data['amount'] : null,
                (bool) ($data['cancel_order'] ?? false)
            );
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json([
            'data' => $payment,
            'message' => 'Đã hoàn tiền Stripe thành công.',
        ]);
    }
}
