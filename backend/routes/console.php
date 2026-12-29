<?php

use App\Modules\BadmintonUtilities\Services\SendReminders;
use App\Modules\Payments\Services\ExpirePendingPayments;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::call(new SendReminders)
    ->name('m14:string-reminders')->hourly()->withoutOverlapping();

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('payments:expire-pending', function () {
    $count = app(ExpirePendingPayments::class)->run();
    $this->info("Expired {$count} pending Stripe orders.");
})->purpose('Release expired unpaid Stripe reservations');

Schedule::command('payments:expire-pending')->everyMinute()->withoutOverlapping();
