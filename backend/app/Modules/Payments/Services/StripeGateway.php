<?php

namespace App\Modules\Payments\Services;

use RuntimeException;
use Stripe\StripeClient;
use Stripe\Webhook;

class StripeGateway implements StripeGatewayInterface
{
    public function createCheckoutSession(array $params): array
    {
        $secret = (string) config('services.stripe.secret');
        if ($secret === '') {
            throw new RuntimeException('Stripe chưa được cấu hình STRIPE_SECRET.');
        }

        $client = new StripeClient($secret);
        $session = $client->checkout->sessions->create($params);

        return [
            'id' => $session->id,
            'url' => (string) $session->url,
            'payment_intent' => $session->payment_intent ? (string) $session->payment_intent : null,
            'expires_at' => $session->expires_at ?? null,
            'raw' => $session->toArray(),
        ];
    }

    public function verifyWebhook(string $payload, string $signatureHeader, string $webhookSecret): array
    {
        if ($webhookSecret === '') {
            throw new RuntimeException('Stripe chưa được cấu hình STRIPE_WEBHOOK_SECRET.');
        }

        $event = Webhook::constructEvent($payload, $signatureHeader, $webhookSecret);

        return $event->toArray();
    }

    public function refundPaymentIntent(string $paymentIntentId, int $amountMinorUnits, string $reason = 'requested_by_customer'): array
    {
        $secret = (string) config('services.stripe.secret');
        if ($secret === '') {
            throw new RuntimeException('Stripe chưa được cấu hình STRIPE_SECRET.');
        }

        $client = new StripeClient($secret);
        $refund = $client->refunds->create([
            'payment_intent' => $paymentIntentId,
            'amount' => $amountMinorUnits,
            'reason' => $reason,
        ]);

        return [
            'id' => $refund->id,
            'status' => (string) $refund->status,
            'amount' => (int) $refund->amount,
            'raw' => $refund->toArray(),
        ];
    }
}
