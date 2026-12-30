<?php

namespace App\Modules\CartCheckout\Http\Requests\Concerns;

use App\Modules\CartCheckout\Exceptions\CartException;

/** The Idempotency-Key header: sending the same key twice returns the first order instead of creating another. */
trait ReadsIdempotencyKey
{
    public function idempotencyKey(string $refusal): ?string
    {
        $key = $this->header('Idempotency-Key');
        if ($key !== null && ! preg_match('/^[\w-]{8,64}$/', $key)) {
            throw new CartException('INVALID_KEY', $refusal);
        }

        return $key;
    }
}
