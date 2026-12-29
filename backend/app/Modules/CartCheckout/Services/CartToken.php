<?php

namespace App\Modules\CartCheckout\Services;

use Illuminate\Support\Str;

/**
 * Guest cart identifier: a UUID signed with the app key.
 * Signing lets GET /cart hand out a token without writing an empty cart row for every visitor or bot,
 * while still refusing tokens that a client made up.
 */
class CartToken
{
    public function issue(): string
    {
        $id = Str::uuid()->toString();

        return $id.'.'.$this->sign($id);
    }

    public function isGenuine(?string $token): bool
    {
        [$id, $signature] = array_pad(explode('.', (string) $token, 2), 2, '');

        return $id !== '' && hash_equals($this->sign($id), $signature);
    }

    private function sign(string $id): string
    {
        return substr(hash_hmac('sha256', 'cart:'.$id, (string) config('app.key')), 0, 32);
    }
}
