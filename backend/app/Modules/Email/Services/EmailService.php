<?php

namespace App\Modules\Email\Services;

use App\Modules\Authentication\Models\PasswordResetOtp;
use App\Modules\Authentication\Models\RegistrationRequest;
use App\Modules\Authentication\Models\User;
use App\Modules\Email\Jobs\DeliverEmail;
use App\Modules\Email\Mail\NotificationMail;
use App\Modules\Email\Mail\OtpMail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Throwable;

class EmailService
{
    public function schedule(string $key, string $kind, string $recipient, array $payload): EmailDelivery
    {
        $delivery = EmailDelivery::firstOrCreate(['event_key' => $key], compact('kind', 'recipient', 'payload'));
        if ($delivery->wasRecentlyCreated) {
            DB::afterCommit(function () use ($delivery): void {
                try {
                    DeliverEmail::dispatch($delivery->id)->afterCommit();
                } catch (Throwable) { /* Delivery state contains a safe retry code. Never log payloads. */
                }
            });
        }

        return $delivery;
    }

    public function otp(PasswordResetOtp $record, string $otp, string $name): EmailDelivery
    {
        return $this->schedule('otp:'.$record->id, 'otp', $record->email, ['otp' => $otp, 'name' => $name, 'otp_id' => $record->id]);
    }

    public function registrationOtp(RegistrationRequest $record, string $otp): EmailDelivery
    {
        return $this->schedule('registration:'.$record->id.':'.$record->challenge_hash, 'registration_otp', $record->email,
            ['otp' => $otp, 'name' => $record->profile['name'], 'registration_id' => $record->id, 'challenge_hash' => $record->challenge_hash]);
    }

    public const ORDER_STATUSES = [
        'pending' => 'Chờ xác nhận', 'confirmed' => 'Đã xác nhận',
        'processing' => 'Đang chuẩn bị', 'shipping' => 'Đang giao hàng',
        'completed' => 'Hoàn tất', 'cancelled' => 'Đã hủy', 'returned' => 'Đã trả hàng',
    ];

    public function welcome(User $user): EmailDelivery
    {
        if (! $user->exists || ! $user->email_verified_at) {
            throw new RuntimeException('Welcome email requires a verified account.');
        }

        return $this->schedule('welcome:'.$user->id, 'welcome', $user->email, ['name' => $user->name]);
    }

    // eventId is the caller's persisted status-change identifier, reused on retries.
    public function orderStatusChanged(Order $order, string $previousStatus, string $eventId): EmailDelivery
    {
        if (! $order->exists || ! isset(self::ORDER_STATUSES[$previousStatus], self::ORDER_STATUSES[$order->status]) ||
            $previousStatus === $order->status || trim($eventId) === '' || strlen($eventId) > 120) {
            throw new RuntimeException('A persisted order, valid status transition and stable event ID are required.');
        }

        return $this->schedule('order:'.$order->id.':status:'.hash('sha256', $eventId), 'order_status', $order->customer_email,
            ['name' => $order->customer_name, 'code' => $order->code,
                'previous_status' => self::ORDER_STATUSES[$previousStatus], 'status' => self::ORDER_STATUSES[$order->status]]);
    }

    // Handoff methods: callers in M06/M05 invoke these inside their transaction, after confirming their business event.
    public function orderConfirmed(Order $order): EmailDelivery
    {
        return $this->schedule('order:'.$order->id.':confirmed', 'order', $order->customer_email,
            ['name' => $order->customer_name, 'code' => $order->code, 'total' => $order->total]);
    }

    public function paymentReceived(Payment $payment): EmailDelivery
    {
        if (! $payment->paid_at) {
            throw new RuntimeException('Payment must be confirmed before sending receipt.');
        }
        $order = $payment->order;

        return $this->schedule('payment:'.$payment->id.':received', 'payment', $order->customer_email,
            ['name' => $order->customer_name, 'code' => $order->code, 'total' => $payment->amount, 'currency' => strtoupper($payment->currency)]);
    }

    // M14 owns opt-in, scheduling and cancellation. Its caller checks these before enqueueing.
    public function stringingReminder(User $user, int $reminderId, CarbonInterface $dueAt): EmailDelivery
    {
        return $this->schedule('stringing:'.$reminderId.':'.$dueAt->format('Y-m-d'), 'reminder', $user->email,
            ['name' => $user->name, 'due_date' => $dueAt->format('d/m/Y')]);
    }

    public function deliver(int $id): void
    {
        $row = DB::transaction(function () use ($id) {
            $row = EmailDelivery::lockForUpdate()->findOrFail($id);
            if (in_array($row->status, ['sent', 'cancelled', 'sending', 'failed'])) {
                return null;
            }
            $row->update(['status' => 'sending', 'attempts' => $row->attempts + 1, 'error_code' => null]);

            return $row;
        });
        if (! $row) {
            return;
        }
        try {
            if (! app()->environment('testing') && ! in_array(config('mail.default'), ['smtp', 'mailtrap_api'], true)) {
                throw new RuntimeException('transport_not_configured');
            }
            // A blank MAIL_URL must not override the individual SMTP settings.
            $smtpUrl = config('mail.mailers.smtp.url');
            if (config('mail.default') === 'smtp' && is_string($smtpUrl) && trim($smtpUrl) === '') {
                config(['mail.mailers.smtp.url' => null]);
            }
            $payload = $row->payload;
            if ($row->kind === 'otp') {
                $otp = PasswordResetOtp::find($payload['otp_id']);
                if (! $otp || $otp->used_at || $otp->verified_at || $otp->expires_at->lte(now()) || ! Hash::check($payload['otp'], $otp->otp_hash)) {
                    $row->update(['status' => 'cancelled', 'payload' => null]);

                    return;
                }
            }
            if ($row->kind === 'registration_otp') {
                $registration = RegistrationRequest::find($payload['registration_id']);
                if (! $registration || $registration->used_at || $registration->expires_at->lte(now()) || $registration->attempts >= 5 ||
                    $registration->challenge_hash !== $payload['challenge_hash'] || ! Hash::check($payload['otp'], $registration->otp_hash ?? '')) {
                    $row->update(['status' => 'cancelled', 'payload' => null]);

                    return;
                }
            }
            $mail = match ($row->kind) {
                'otp' => new OtpMail($payload['otp'], $payload['name']),
                'registration_otp' => new OtpMail($payload['otp'], $payload['name'], 'registration'),
                default => new NotificationMail($row->kind, $payload),
            };
            if (config('mail.default') === 'mailtrap_api') {
                $token = trim((string) config('services.mailtrap.token'));
                $sender = trim((string) config('mail.from.address'));
                if ($token === '' || ! filter_var($sender, FILTER_VALIDATE_EMAIL)) {
                    throw new RuntimeException('transport_not_configured');
                }
                $mail->build();
                $html = view($mail->view, $mail->buildViewData())->render();
                // Never retry automatically: a timed-out request may already be accepted.
                // Disable redirects so the bearer token cannot leave the provider endpoint.
                $response = Http::withToken($token)->acceptJson()->connectTimeout(5)->timeout(15)
                    ->withoutRedirecting()->post('https://send.api.mailtrap.io/api/send', [
                        'from' => ['email' => $sender, 'name' => (string) config('mail.from.name')],
                        'to' => [['email' => $row->recipient]],
                        'subject' => $mail->subject,
                        'html' => $html,
                    ]);
                if (! $response->successful() || $response->json('success') !== true) {
                    throw new RuntimeException('provider_rejected');
                }
            } else {
                Mail::to($row->recipient)->send($mail);
            }
            $row->update(['status' => 'sent', 'sent_at' => now(), 'payload' => null]);
        } catch (Throwable $exception) {
            $row->update(['status' => $row->attempts >= 3 ? 'failed' : 'pending', 'error_code' => 'delivery_failed']);
            // Only a generic exception enters failed_jobs; provider traces can contain secrets.
            throw new RuntimeException('Email delivery failed. Retry from the email dashboard.');
        }
    }
}
