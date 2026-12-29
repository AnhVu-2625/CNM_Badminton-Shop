<?php

namespace Tests\Support;

use App\Modules\Payments\Services\StripeGateway;
use App\Modules\Payments\Services\StripeGatewayInterface;

/** Only the external transport is simulated; controllers, signature checking and database writes are real. */
class CheckoutGateway implements StripeGatewayInterface
{
    public int $sessions = 0;

    public int $refunds = 0;

    public function createCheckoutSession(array $params): array
    {
        $id = 'cs_flow_'.++$this->sessions;

        return ['id' => $id, 'url' => 'https://checkout.stripe.com/pay/'.$id, 'payment_intent' => null,
            'expires_at' => now()->addMinutes(30)->timestamp, 'raw' => ['id' => $id]];
    }

    public function verifyWebhook(string $payload, string $signatureHeader, string $webhookSecret): array
    {
        return (new StripeGateway)->verifyWebhook($payload, $signatureHeader, $webhookSecret);
    }

    public function refundPaymentIntent(string $paymentIntentId, int $amountMinorUnits, string $reason = 'requested_by_customer'): array
    {
        return ['id' => 're_flow_'.++$this->refunds, 'status' => 'succeeded', 'amount' => $amountMinorUnits, 'raw' => []];
    }
}
