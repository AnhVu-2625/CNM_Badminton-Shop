<?php

namespace App\Modules\Email\Tests\Feature;

use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use App\Modules\Email\Mail\NotificationMail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use App\Modules\Orders\Models\Order;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use RuntimeException;

class EmailLifecycleTest extends Tv1TestCase
{
    public function test_welcome_is_created_only_after_successful_signup_and_sent_once_without_secrets(): void
    {
        Mail::fake();
        $email = Str::uuid().'@example.test';
        $signup = $this->api('POST', '/auth/register', ['name' => '<script>Customer</script>', 'email' => $email,
            'password' => 'Password@123', 'password_confirmation' => 'Password@123'])->assertAccepted();
        $otp = EmailDelivery::where('kind', 'registration_otp')->firstOrFail()->payload['otp'];
        $this->assertDatabaseMissing('email_deliveries', ['kind' => 'welcome']);
        $data = ['email' => $email, 'challenge' => $signup->json('data.challenge'), 'otp' => $otp === '123456' ? '654321' : '123456'];
        $this->api('POST', '/auth/register/verify-otp', $data)->assertUnprocessable();
        $this->assertDatabaseMissing('email_deliveries', ['kind' => 'welcome']);
        $data['otp'] = $otp;
        $this->api('POST', '/auth/register/verify-otp', $data)->assertCreated();
        $this->api('POST', '/auth/register/verify-otp', $data)->assertUnprocessable();
        $row = EmailDelivery::where('kind', 'welcome')->sole();
        $this->assertSame($email, $row->recipient);
        $this->assertSame(['name'], array_keys($row->payload));
        $service = app(EmailService::class);
        $service->deliver($row->id);
        $service->deliver($row->id);
        Mail::assertSent(NotificationMail::class, fn ($mail) => $mail->kind === 'welcome' && $mail->hasTo($email));
        $this->assertNull($row->fresh()->payload);
        $html = (new NotificationMail('welcome', ['name' => '<script>Customer</script>']))->render();
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringContainsString('xác minh email thành công', $html);
    }

    public function test_welcome_rejects_unverified_accounts(): void
    {
        $this->expectException(RuntimeException::class);
        app(EmailService::class)->welcome($this->person());
    }

    public function test_status_notifications_dedupe_same_event_but_allow_later_repeated_status(): void
    {
        Mail::fake();
        $order = Order::create(['code' => 'TV1-'.Str::uuid(), 'customer_name' => '<script>Customer</script>', 'customer_email' => 'customer@example.test',
            'customer_phone' => '0900000000', 'shipping_address' => [], 'status' => 'confirmed']);
        $service = app(EmailService::class);
        $one = $service->orderStatusChanged($order, 'pending', 'change-1');
        $two = $service->orderStatusChanged($order, 'pending', 'change-1');
        $this->assertSame($one->id, $two->id);
        $order->update(['status' => 'processing']);
        $next = $service->orderStatusChanged($order, 'confirmed', 'change-2');
        $order->update(['status' => 'confirmed']);
        $repeat = $service->orderStatusChanged($order, 'processing', 'change-3');
        foreach ([$one, $next, $repeat] as $row) {
            $service->deliver($row->id);
            $service->deliver($row->id);
        }
        Mail::assertSent(NotificationMail::class, 3);
        $html = (new NotificationMail('order_status', ['name' => '<script>Test</script>', 'code' => $order->code, 'previous_status' => 'Chờ xác nhận', 'status' => 'Đã xác nhận']))->render();
        $this->assertStringContainsString('Đã xác nhận', $html);
        $this->assertStringNotContainsString('<script>', $html);
    }

    public function test_status_notification_rejects_missing_event_id_or_unchanged_status(): void
    {
        $order = Order::create(['code' => 'TV1-'.Str::uuid(), 'customer_name' => 'Customer', 'customer_email' => 'customer@example.test', 'customer_phone' => '0900000000', 'shipping_address' => [], 'status' => 'confirmed']);
        $service = app(EmailService::class);
        foreach ([['confirmed', 'change-1'], ['pending', ''], ['unknown', 'change-2']] as [$before, $event]) {
            try {
                $service->orderStatusChanged($order, $before, $event);
                $this->fail('Invalid event must be rejected.');
            } catch (RuntimeException) {
                $this->assertDatabaseMissing('email_deliveries', ['kind' => 'order_status']);
            }
        }
    }
}
