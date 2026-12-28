<?php

namespace App\Modules\Authentication\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class StrongPassword implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }
        $missing = [];
        if (mb_strlen($value) < 8) {
            $missing[] = 'ít nhất 8 ký tự';
        }
        foreach (['/\p{Ll}/u' => 'chữ thường', '/\p{Lu}/u' => 'chữ in hoa', '/\p{N}/u' => 'chữ số', '/[\p{P}\p{S}]/u' => 'ký tự đặc biệt'] as $pattern => $label) {
            if (! preg_match($pattern, $value)) {
                $missing[] = $label;
            }
        }
        if ($missing) {
            $fail('Mật khẩu phải có '.implode(', ', $missing).'.');
        }
    }
}
