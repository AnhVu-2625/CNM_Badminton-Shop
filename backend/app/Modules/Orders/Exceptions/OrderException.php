<?php

namespace App\Modules\Orders\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** An order rule refused the request. Clients branch on `code`, people read `message`. */
class OrderException extends RuntimeException
{
    public function __construct(public readonly string $errorCode, string $message, public readonly int $status = 409)
    {
        parent::__construct($message);
    }

    public function report(): bool
    {
        return true; // Expected outcome: keep it out of the error log.
    }

    public function render(): JsonResponse
    {
        return response()->json(['code' => $this->errorCode, 'message' => $this->getMessage()], $this->status);
    }
}
