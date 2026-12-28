<?php

namespace App\Modules\Email\Tests\Feature;

use App\Modules\Authentication\Models\PasswordResetOtp;
use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use App\Modules\Email\Mail\NotificationMail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Symfony\Component\Mailer\Transport\Smtp\EsmtpTransport;

class EmailDeliveryTest extends Tv1TestCase
{
    public function test_duplicate_events_send_once_and_clear_encrypted_payload(): void
    {
        Mail::fake();
        $service = app(EmailService::class);
        $one = $service->schedule('order:123:confirmed', 'order', 'person@example.test', ['name' => '<script>alert(1)</script>', 'code' => 'TEST-123', 'total' => 100]);
        $two = $service->schedule('order:123:confirmed', 'order', 'person@example.test', ['name' => 'Different', 'code' => 'TEST-123', 'total' => 100]);
        $this->assertSame($one->id, $two->id);
        $service->deliver($one->id);
        $service->deliver($one->id);
        Mail::assertSent(NotificationMail::class, 1);
        $this->assertSame('sent', $one->fresh()->status);
        $this->assertNull($one->fresh()->payload);
        $html = (new NotificationMail('order', ['name' => '<script>alert(1)</script>', 'code' => 'TEST', 'total' => 100]))->render();
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
    }

    public function test_blank_smtp_url_does_not_disable_host_based_smtp_configuration(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.url' => '', 'mail.mailers.smtp.host' => 'smtp.example.test',
            'mail.mailers.smtp.port' => 587, 'mail.mailers.smtp.scheme' => 'smtp']);
        $manager = Mail::getFacadeRoot();
        Mail::fake();
        $service = app(EmailService::class);
        $row = $service->schedule('test:blank-url', 'test', 'person@example.test', ['name' => 'Test']);
        $service->deliver($row->id);
        Mail::assertSent(NotificationMail::class, 1);
        Mail::swap($manager);
        // Construct the real transport, without connecting or sending any email.
        $this->assertInstanceOf(EsmtpTransport::class,
            Mail::mailer('smtp')->getSymfonyTransport());
    }

    public function test_transport_failure_is_retryable_without_persisting_provider_secrets(): void
    {
        $manager = Mail::getFacadeRoot();
        $service = app(EmailService::class);
        $row = $service->schedule('test:failed', 'test', 'person@example.test', ['name' => 'Test']);
        Mail::shouldReceive('to')->once()->andThrow(new RuntimeException('private-provider-password'));
        try {
            $service->deliver($row->id);
            $this->fail('Expected safe delivery error');
        } catch (RuntimeException $error) {
            $this->assertStringNotContainsString('private-provider-password', $error->getMessage());
        }
        $this->assertSame('pending', $row->fresh()->status);
        $this->assertSame('delivery_failed', $row->fresh()->error_code);
        Mail::swap($manager);
        Mail::fake();
        $service->deliver($row->id);
        $service->deliver($row->id);
        Mail::assertSent(NotificationMail::class, 1);
    }

    public function test_email_journal_requires_admin_and_never_returns_payload(): void
    {
        $admin = $this->person('ADMIN');
        $staff = $this->person('EMPLOYEE');
        $row = EmailDelivery::create(['event_key' => 'private', 'kind' => 'otp', 'recipient' => 'person@example.test', 'payload' => ['otp' => '123456']]);
        $this->api('GET', '/admin/emails', [], $this->token($staff))->assertForbidden();
        $this->api('GET', '/admin/emails', [], $this->token($admin))->assertOk()->assertJsonMissingPath('data.0.payload');
        $row->update(['status' => 'sent', 'payload' => null]);
        $this->api('POST', '/admin/emails/'.$row->id.'/retry', [], $this->token($admin))->assertStatus(409);
    }

    public function test_expired_otp_is_cancelled_before_sending(): void
    {
        Mail::fake();
        $user = $this->person();
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $row = EmailDelivery::firstOrFail();
        PasswordResetOtp::firstOrFail()->update(['expires_at' => now()->subMinute()]);
        app(EmailService::class)->deliver($row->id);
        Mail::assertNothingSent();
        $this->assertSame('cancelled', $row->fresh()->status);
        $this->assertNull($row->fresh()->payload);
    }

    public function test_stringing_reminder_contract_has_a_stable_key_and_its_own_template(): void
    {
        Mail::fake();
        $user = $this->person();
        $service = app(EmailService::class);
        $due = now()->addMonth();
        $one = $service->stringingReminder($user, 123, $due);
        $two = $service->stringingReminder($user, 123, $due);
        $this->assertSame($one->id, $two->id);
        $service->deliver($one->id);
        Mail::assertSent(NotificationMail::class, fn ($mail) => $mail->kind === 'reminder' && $mail->details['due_date'] === $due->format('d/m/Y'));
    }
}
