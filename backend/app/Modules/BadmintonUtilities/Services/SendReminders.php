<?php

namespace App\Modules\BadmintonUtilities\Services;

use App\Modules\BadmintonUtilities\Models\StringReminder;
use App\Modules\Email\Services\EmailService;
use App\Modules\Orders\Models\Order;
use Illuminate\Support\Facades\DB;

class SendReminders
{
    public function __invoke(): void
    {
        StringReminder::where('enabled', true)->whereNull('sent_at')->where('due_at', '<=', now())
            ->whereHas('order', fn ($q) => $q->where('status', 'completed'))->eachById(function ($candidate) {
                try {
                    DB::transaction(function () use ($candidate) {
                        $order = Order::lockForUpdate()->find($candidate->order_id);
                        if ($order?->status !== 'completed' || ! $order->user?->email) {
                            return;
                        }
                        $row = StringReminder::lockForUpdate()->find($candidate->id);
                        if (! $row?->enabled || $row->sent_at || ! $row->due_at || $row->due_at->isFuture()) {
                            return;
                        }
                        // M11 owns delivery and retries once the reminder is scheduled.
                        app(EmailService::class)->stringingReminder($order->user, $row->id, $row->due_at);
                        $row->sent_at = now();
                        $row->save();
                    });
                } catch (\Throwable $e) {
                    report($e);
                }
            });
    }
}
