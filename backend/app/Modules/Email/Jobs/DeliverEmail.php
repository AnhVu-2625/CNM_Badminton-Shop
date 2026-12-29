<?php

namespace App\Modules\Email\Jobs;

use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class DeliverEmail implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 40;

    public function __construct(public int $deliveryId)
    {
        $this->afterCommit();
    }

    public function backoff(): array
    {
        return [30, 120, 300];
    }

    public function handle(EmailService $service): void
    {
        $service->deliver($this->deliveryId);
    }

    public function failed(?Throwable $exception): void
    {
        // Do not serialize provider errors or the OTP into our delivery log.
        EmailDelivery::whereKey($this->deliveryId)->where('status', 'pending')
            ->update(['status' => 'failed', 'error_code' => 'retries_exhausted']);
    }
}
