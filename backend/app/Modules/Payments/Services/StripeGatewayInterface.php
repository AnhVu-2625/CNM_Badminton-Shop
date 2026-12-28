<?php

namespace App\Modules\Payments\Services;

interface StripeGatewayInterface
{
    /**
     * Create a Stripe Checkout Session and return ['id' => string, 'url' => string, 'payment_intent' => ?string, 'expires_at' => ?int, 'raw' => array].
     */
    public function createCheckoutSession(array $params): array;

    /**
     * Verify a Stripe webhook signature and return the parsed event array.
     */
    public function verifyWebhook(string $payload, string $signatureHeader, string $webhookSecret): array;

    /**
     * Refund a Stripe PaymentIntent and return ['id' => string, 'status' => string, 'amount' => int, 'raw' => array].
     */
    public function refundPaymentIntent(string $paymentIntentId, int $amountMinorUnits, string $reason = 'requested_by_customer'): array;
}
