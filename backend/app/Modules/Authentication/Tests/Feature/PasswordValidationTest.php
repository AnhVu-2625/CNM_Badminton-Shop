<?php

namespace App\Modules\Authentication\Tests\Feature;

use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use App\Modules\Email\Models\EmailDelivery;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class PasswordValidationTest extends Tv1TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Exercise many validation cases in one test without hitting route request limits.
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
    }

    private function invalidPasswords(): array
    {
        return ['', 'Aa1!aaa', 'PASSWORD1!', 'password1!', 'Password!', 'Password1', 'Password1 ', str_repeat('a', 129).'A1!'];
    }

    private function signupData(string $password = 'Abcde1!x'): array
    {
        return ['name' => 'Customer', 'email' => Str::uuid().'@example.test', 'password' => $password, 'password_confirmation' => $password];
    }

    public function test_registration_rejects_each_missing_password_condition_before_sending_mail(): void
    {
        foreach ($this->invalidPasswords() as $password) {
            $this->api('POST', '/auth/register', $this->signupData($password))->assertUnprocessable()->assertJsonValidationErrors('password');
        }
        $this->assertDatabaseCount('registration_requests', 0);
        $this->assertDatabaseCount('email_deliveries', 0);
        $this->assertDatabaseCount('users', 0);
        $this->api('POST', '/auth/register', $this->signupData())->assertAccepted();
    }

    public function test_registration_required_fields_email_and_confirmation_have_clear_vietnamese_errors(): void
    {
        foreach (['name', 'email', 'password', 'password_confirmation'] as $field) {
            $data = $this->signupData();
            unset($data[$field]);
            $response = $this->api('POST', '/auth/register', $data)->assertUnprocessable()->assertJsonValidationErrors($field);
            $this->assertStringContainsString('không được để trống', $response->json('errors.'.$field.'.0'));
        }
        $data = $this->signupData();
        $data['email'] = 'not-an-email';
        $this->api('POST', '/auth/register', $data)->assertUnprocessable()->assertJsonPath('errors.email.0', 'Email không đúng định dạng.');
        $data = $this->signupData();
        $data['password_confirmation'] = 'Different@123';
        $this->api('POST', '/auth/register', $data)->assertUnprocessable()->assertJsonPath('errors.password.0', 'Xác nhận mật khẩu không khớp.');
    }

    public function test_change_and_reset_password_cannot_bypass_the_same_policy(): void
    {
        $user = $this->person();
        $token = $this->token($user);
        $this->api('POST', '/auth/forgot-password', ['email' => $user->email])->assertOk();
        $otp = EmailDelivery::latest('id')->firstOrFail()->payload['otp'];
        $reset = $this->api('POST', '/auth/verify-otp', ['email' => $user->email, 'otp' => $otp])->assertOk()->json('data.reset_token');
        foreach ($this->invalidPasswords() as $password) {
            $data = ['password' => $password, 'password_confirmation' => $password];
            $this->api('PUT', '/auth/password', $data + ['current_password' => 'Password@123'], $token)->assertUnprocessable()->assertJsonValidationErrors('password');
            $this->api('POST', '/auth/reset-password', $data + ['email' => $user->email, 'reset_token' => $reset])->assertUnprocessable()->assertJsonValidationErrors('password');
        }
        $this->assertTrue(Hash::check('Password@123', $user->fresh()->password));
        $this->api('GET', '/auth/me', [], $token)->assertOk();
        $this->api('POST', '/auth/reset-password', ['email' => $user->email, 'reset_token' => $reset, 'password' => 'Abcde1!x', 'password_confirmation' => 'Abcde1!x'])->assertOk();
        $this->assertTrue(Hash::check('Abcde1!x', $user->fresh()->password));
    }

    public function test_admin_password_changes_follow_policy_but_blank_edit_keeps_existing_password(): void
    {
        $admin = $this->person('ADMIN');
        $customer = $this->person();
        $token = $this->token($admin);
        foreach ($this->invalidPasswords() as $password) {
            $data = $this->signupData($password) + ['role' => 'CUSTOMER'];
            $this->api('POST', '/admin/users', $data, $token)->assertUnprocessable()->assertJsonValidationErrors('password');
            if ($password !== '') {
                $this->api('PUT', '/admin/users/'.$customer->id, ['password' => $password, 'password_confirmation' => $password], $token)->assertUnprocessable()->assertJsonValidationErrors('password');
            }
        }
        $this->api('PUT', '/admin/users/'.$customer->id, ['name' => 'Updated', 'password' => '', 'password_confirmation' => ''], $token)->assertOk();
        $this->assertTrue(Hash::check('Password@123', $customer->fresh()->password));
        $this->api('POST', '/admin/users', $this->signupData() + ['role' => 'CUSTOMER'], $token)->assertCreated();
    }
}
