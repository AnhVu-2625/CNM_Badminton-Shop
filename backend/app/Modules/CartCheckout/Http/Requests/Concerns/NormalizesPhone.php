<?php

namespace App\Modules\CartCheckout\Http\Requests\Concerns;

/** Accepts "+84 901-234-567" and "0901.234.567" alike; both are stored as 0901234567. */
trait NormalizesPhone
{
    protected function prepareForValidation(): void
    {
        $phone = $this->input('customer_phone');
        if (is_string($phone)) {
            $digits = preg_replace('/[\s.\-()]/', '', $phone);
            $this->merge(['customer_phone' => preg_replace('/^\+?84/', '0', $digits)]);
        }
    }
}
