<?php

namespace App\Modules\CartCheckout\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** A business rule refused the request. Clients branch on `code`, people read `message`. */
class CartException extends RuntimeException
{
    public function __construct(
        public readonly string $errorCode,
        string $message,
        public readonly int $status = 422,
        public readonly array $details = [],
    ) {
        parent::__construct($message);
    }

    public function report(): bool
    {
        return true; // Expected outcome: keep it out of the error log.
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'code' => $this->errorCode,
            'message' => $this->getMessage(),
            ...($this->details ? ['details' => $this->details] : []),
        ], $this->status);
    }
}
