<?php

namespace App\Modules\Authentication\Tests\Feature;

use App\Modules\Authentication\Models\PasswordResetOtp;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use App\Modules\Email\Mail\OtpMail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class AuthenticationTest extends Tv1TestCase
{
    public function test_registration_creates_only_a_customer_after_email_otp_verification(): void
    {
        $data = ['name' => 'New person', 'email' => 'NEW@example.test', 'username' => 'newperson', 'password' => 'Password@123',
            'password_confirmation' => 'Password@123', 'role' => 'ADMIN', 'status' => 'locked', 'email_verified_at' => now()->subYear()->toISOString()];
        $challenge = $this->api('POST', '/auth/register', $data)->assertAccepted()->assertJsonMissingPath('data.token')->json('data.challenge');
        $this->assertSame(0, User::count());
        $otp = EmailDelivery::where('kind', 'registration_otp')->firstOrFail()->payload['otp'];
        $response = $this->api('POST', '/auth/register/verify-otp', ['email' => 'new@example.test', 'challenge' => $challenge, 'otp' => $otp]);
        $response->assertCreated()->assertJsonPath('data.user.roles.0', 'CUSTOMER')->assertJsonPath('data.user.status', 'active');
        $user = User::where('email', 'new@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('Password@123', $user->password));
        $this->assertNotNull($user->email_verified_at);
        $this->assertSame(now()->toDateString(), $user->email_verified_at->toDateString());
        $response->assertJsonMissingPath('data.user.password');
    }

    public function test_login_rate_limit_and_locked_accounts(): void
    {
        $user = $this->person();
        for ($i = 0; $i < 5; $i++) {
            $this->api('POST', '/auth/login', ['login' => $user->email, 'password' => 'wrong-password'])->assertUnprocessable();
        }
        $this->api('POST', '/auth/login', ['login' => $user->email, 'password' => 'Password@123'])->assertStatus(429);
        $locked = $this->person('CUSTOMER', ['status' => 'locked']);
        $this->api('POST', '/auth/login', ['login' => $locked->username, 'password' => 'Password@123'])->assertForbidden();
    }

    public function test_logout_revokes_only_current_token_and_logout_all_revokes_the_rest(): void
    {
        $user = $this->person();
        $one = $this->token($user);
        $two = $this->token($user);
        $this->api('POST', '/auth/logout', [], $one)->assertOk();
        $this->api('GET', '/auth/me', [], $one)->assertUnauthorized();
        $this->api('GET', '/auth/me', [], $two)->assertOk();
        $this->api('POST', '/auth/logout-all', [], $two)->assertOk();
        $this->api('GET', '/auth/me', [], $two)->assertUnauthorized();
    }

    public function test_profile_password_update_revokes_sessions_and_ignores_role_fields(): void
    {
        $user = $this->person();
        $token = $this->token($user);
        $this->api('PUT', '/auth/profile', ['name' => 'Updated', 'phone' => '0901234567', 'role' => 'ADMIN', 'status' => 'locked'], $token)->assertOk()->assertJsonPath('data.roles.0', 'CUSTOMER')->assertJsonPath('data.status', 'active');
        $this->api('PUT', '/auth/password', ['current_password' => 'wrong', 'password' => 'NewPassword@123', 'password_confirmation' => 'NewPassword@123'], $token)->assertUnprocessable();
        $this->api('PUT', '/auth/password', ['current_password' => 'Password@123', 'password' => 'NewPassword@123', 'password_confirmation' => 'NewPassword@123'], $token)->assertOk();
        $this->api('GET', '/auth/me', [], $token)->assertUnauthorized();
        $this->assertTrue(Hash::check('NewPassword@123', $user->fresh()->password));
    }

    public function test_addresses_are_owned_and_have_one_default(): void
    {
        $user = $this->person();
        $other = $this->person();
        $token = $this->token($user);
        $data = ['receiver_name' => 'Receiver', 'phone' => '0901234567', 'line1' => '1 Test street', 'city' => 'HCM'];
        $first = $this->api('POST', '/auth/addresses', $data, $token)->assertCreated()->json('data.id');
        $second = $this->api('POST', '/auth/addresses', $data + ['is_default' => true], $token)->assertCreated()->json('data.id');
        $this->assertSame(1, $user->addresses()->where('is_default', true)->count());
        $otherToken = $this->token($other);
        $this->api('PUT', '/auth/addresses/'.$first, $data, $otherToken)->assertNotFound();
        $this->api('DELETE', '/auth/addresses/'.$first, [], $otherToken)->assertNotFound();
        $this->api('DELETE', '/auth/addresses/'.$second, [], $token)->assertOk();
        $this->assertTrue($user->addresses()->findOrFail($first)->is_default);
    }

    public function test_otp_reset_is_single_use_and_revokes_all_old_tokens(): void
    {
        Mail::fake();
        $user = $this->person();
        $token = $this->token($user);
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $delivery = EmailDelivery::where('kind', 'otp')->firstOrFail();
        $otp = $delivery->payload['otp'];
        $this->assertStringNotContainsString($otp, $delivery->getRawOriginal('payload'));
        app(EmailService::class)->deliver($delivery->id);
        Mail::assertSent(OtpMail::class, fn ($mail) => $mail->otp === $otp);
        $verified = $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertOk();
        $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertUnprocessable();
        $data = ['email' => $user->email, 'reset_token' => $verified->json('data.reset_token'), 'password' => 'ChangedPassword@123', 'password_confirmation' => 'ChangedPassword@123'];
        $this->api('POST', '/auth/reset-password', $data)->assertOk();
        $this->api('POST', '/auth/reset-password', $data)->assertUnprocessable();
        $this->api('GET', '/auth/me', [], $token)->assertUnauthorized();
        $this->assertTrue(Hash::check('ChangedPassword@123', $user->fresh()->password));
    }

    public function test_password_reset_otp_is_valid_at_59_seconds_but_expires_at_60_seconds(): void
    {
        $this->travelTo(now()->startOfSecond());
        $user = $this->person();
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $otp = EmailDelivery::latest('id')->firstOrFail()->payload['otp'];
        $this->assertTrue(PasswordResetOtp::firstOrFail()->expires_at->equalTo(now()->addSeconds(60)));
        $this->travel(59)->seconds();
        $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertOk();
        $this->travel(1)->seconds();
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $otp = EmailDelivery::latest('id')->firstOrFail()->payload['otp'];
        $this->travel(60)->seconds();
        $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertUnprocessable();
    }

    public function test_otp_attempt_limit_expiry_and_uniform_forgot_response(): void
    {
        $user = $this->person();
        $known = $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk()->json('message');
        $this->api('POST', '/auth/forgot-password', ['email' => 'unknown@example.test'])->assertOk()->assertJsonPath('message', $known);
        $delivery = EmailDelivery::firstOrFail();
        $otp = $delivery->payload['otp'];
        $wrong = $otp === '123456' ? '654321' : '123456';
        for ($i = 0; $i < 5; $i++) {
            $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $wrong])->assertUnprocessable();
        }
        $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertStatus(429);
        $record = PasswordResetOtp::firstOrFail();
        $record->update(['expires_at' => now()->subMinute(), 'attempts' => 0]);
        $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertUnprocessable();
    }

    public function test_resend_invalidates_the_old_challenge(): void
    {
        $user = $this->person();
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $old = PasswordResetOtp::firstOrFail();
        $old->update(['last_sent_at' => now()->subMinutes(2)]);
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $this->assertNotNull($old->fresh()->used_at);
        $this->assertSame(2, PasswordResetOtp::count());
    }
}
