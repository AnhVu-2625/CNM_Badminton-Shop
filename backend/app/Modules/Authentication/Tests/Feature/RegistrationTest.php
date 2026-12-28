<?php

namespace App\Modules\Authentication\Tests\Feature;

use App\Modules\Authentication\Models\RegistrationRequest;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use App\Modules\Email\Mail\OtpMail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class RegistrationTest extends Tv1TestCase
{
    private function signup(): array
    {
        $email = Str::uuid().'@example.test';
        $response = $this->api('POST', '/auth/register', ['email' => $email, 'username' => 'signup_'.Str::random(8), 'name' => '<script>Customer</script>',
            'password' => 'Password@123', 'password_confirmation' => 'Password@123'])->assertAccepted();
        $delivery = EmailDelivery::where('kind', 'registration_otp')->latest('id')->firstOrFail();

        return ['email' => $email, 'challenge' => $response->json('data.challenge'), 'otp' => $delivery->payload['otp']];
    }

    public function test_request_sends_registration_mail_without_creating_a_login_or_user(): void
    {
        Mail::fake();
        $data = $this->signup();
        $this->assertSame(0, User::count());
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->api('POST', '/auth/login', ['login' => $data['email'], 'password' => 'Password@123'])->assertUnprocessable();
        $row = RegistrationRequest::firstOrFail();
        $this->assertStringNotContainsString('Password@123', $row->getRawOriginal('profile'));
        $this->assertTrue(Hash::check('Password@123', $row->profile['password']));
        $this->assertStringNotContainsString($data['otp'], $row->getRawOriginal('otp_hash'));
        $delivery = EmailDelivery::firstOrFail();
        app(EmailService::class)->deliver($delivery->id);
        Mail::assertSent(OtpMail::class, fn ($mail) => $mail->purpose === 'registration' && $mail->hasTo($data['email']) && $mail->otp === $data['otp']);
        $html = (new OtpMail($data['otp'], '<script>Customer</script>', 'registration'))->render();
        $this->assertStringContainsString('tạo tài khoản', $html);
        $this->assertStringNotContainsString('<script>', $html);
    }

    public function test_registration_and_resend_report_delivery_failure_and_success_without_creating_an_account(): void
    {
        $calls = 0;
        $this->mock(EmailService::class, function ($mock) use (&$calls): void {
            $mock->shouldReceive('registrationOtp')->twice()->andReturnUsing(function ($row, $otp) use (&$calls) {
                return EmailDelivery::create(['event_key' => 'registration:'.$row->id.':'.$row->challenge_hash,
                    'kind' => 'registration_otp', 'recipient' => $row->email,
                    'payload' => ['otp' => $otp], 'status' => ++$calls === 1 ? 'failed' : 'sent']);
            });
        });
        $email = Str::uuid().'@example.test';
        $start = $this->api('POST', '/auth/register', ['email' => $email, 'name' => 'Customer',
            'password' => 'Password@123', 'password_confirmation' => 'Password@123'])
            ->assertAccepted()->assertJsonPath('data.delivery_status', 'failed');
        $this->assertSame(0, User::count());
        $this->assertDatabaseCount('personal_access_tokens', 0);
        RegistrationRequest::firstOrFail()->update(['last_sent_at' => now()->subMinutes(2)]);
        $this->api('POST', '/auth/register/resend-otp', ['email' => $email, 'challenge' => $start->json('data.challenge')])
            ->assertAccepted()->assertJsonPath('data.delivery_status', 'sent');
        $this->assertSame(0, User::count());
    }

    public function test_success_creates_account_once_and_clears_pending_secrets(): void
    {
        $data = $this->signup();
        $response = $this->api('POST', '/auth/register/verify-otp', $data)->assertCreated();
        $this->api('GET', '/auth/me', [], $response->json('data.token'))->assertOk();
        $this->api('POST', '/auth/register/verify-otp', $data)->assertUnprocessable();
        $this->assertSame(1, User::count());
        $row = RegistrationRequest::firstOrFail();
        $this->assertNotNull($row->used_at);
        $this->assertNull($row->profile);
        $this->assertNull($row->otp_hash);
        $this->assertNull($row->challenge_hash);
    }

    public function test_signup_otp_is_valid_at_59_seconds_but_expires_at_60_seconds(): void
    {
        $this->travelTo(now()->startOfSecond());
        $valid = $this->signup();
        $this->assertTrue(RegistrationRequest::firstOrFail()->expires_at->equalTo(now()->addSeconds(60)));
        $this->travel(59)->seconds();
        $this->api('POST', '/auth/register/verify-otp', $valid)->assertCreated();
        $expired = $this->signup();
        $this->travel(60)->seconds();
        $this->api('POST', '/auth/register/verify-otp', $expired)->assertUnprocessable();
        $this->assertDatabaseMissing('users', ['email' => $expired['email']]);
    }

    public function test_wrong_codes_are_limited_and_cannot_create_account(): void
    {
        $data = $this->signup();
        $wrong = $data;
        $wrong['otp'] = $data['otp'] === '123456' ? '654321' : '123456';
        for ($i = 0; $i < 5; $i++) {
            $this->api('POST', '/auth/register/verify-otp', $wrong)->assertUnprocessable();
        }
        $this->api('POST', '/auth/register/verify-otp', $data)->assertStatus(429);
        $this->assertSame(5, RegistrationRequest::firstOrFail()->attempts);
        $this->assertSame(0, User::count());
    }

    public function test_expired_code_and_code_from_another_email_or_session_are_rejected(): void
    {
        $data = $this->signup();
        $this->api('POST', '/auth/register/verify-otp', array_replace($data, ['email' => 'another@example.test']))->assertUnprocessable();
        $this->api('POST', '/auth/register/verify-otp', array_replace($data, ['challenge' => str_repeat('x', 64)]))->assertUnprocessable();
        RegistrationRequest::firstOrFail()->update(['expires_at' => now()->subSecond()]);
        $this->api('POST', '/auth/register/verify-otp', $data)->assertUnprocessable();
        $this->assertSame(0, User::count());
    }

    public function test_resend_enforces_cooldown_rotates_session_and_cancels_stale_email(): void
    {
        Mail::fake();
        $old = $this->signup();
        $delivery = EmailDelivery::firstOrFail();
        $this->api('POST', '/auth/register/resend-otp', $old)->assertStatus(429)->assertJsonPath('retry_after', 60);
        RegistrationRequest::firstOrFail()->update(['last_sent_at' => now()->subMinutes(2)]);
        $new = $this->api('POST', '/auth/register/resend-otp', $old)->assertAccepted()->json('data');
        $this->assertNotSame($old['challenge'], $new['challenge']);
        $this->api('POST', '/auth/register/verify-otp', $old)->assertUnprocessable();
        app(EmailService::class)->deliver($delivery->id);
        $this->assertSame('cancelled', $delivery->fresh()->status);
        Mail::assertNothingSent();
        $otp = EmailDelivery::latest('id')->firstOrFail()->payload['otp'];
        $this->api('POST', '/auth/register/verify-otp', ['email' => $new['email'], 'challenge' => $new['challenge'], 'otp' => $otp])->assertCreated();
    }

    public function test_a_username_claimed_before_verification_does_not_create_partial_user(): void
    {
        $data = $this->signup();
        $row = RegistrationRequest::firstOrFail();
        $this->person('CUSTOMER', ['username' => $row->profile['username']]);
        $this->api('POST', '/auth/register/verify-otp', $data)->assertUnprocessable()->assertJsonValidationErrors('username');
        $this->assertDatabaseMissing('users', ['email' => $data['email']]);
        $this->assertNull($row->fresh()->used_at);
    }

    public function test_used_or_expired_signup_emails_are_not_sent_by_late_jobs(): void
    {
        Mail::fake();
        $data = $this->signup();
        $row = EmailDelivery::firstOrFail();
        $this->api('POST', '/auth/register/verify-otp', $data)->assertCreated();
        app(EmailService::class)->deliver($row->id);
        $this->assertSame('cancelled', $row->fresh()->status);
        Mail::assertNothingSent();
    }
}
