<?php

namespace App\Modules\Authentication\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\PasswordResetOtp;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Rules\StrongPassword;
use App\Modules\Authentication\Services\AccountValidation;
use App\Modules\Authentication\Services\UserPayload;
use App\Modules\Email\Services\EmailService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = AccountValidation::validate($request, ['login' => 'required|string|max:255', 'password' => 'required|string|max:128']);
        $key = 'auth-login:'.hash('sha256', strtolower(trim($data['login'])).'|'.$request->ip());
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json(['message' => 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.'], 429)->header('Retry-After', (string) RateLimiter::availableIn($key));
        }
        $login = trim($data['login']);
        try {
            $session = DB::transaction(function () use ($login, $data) {
                $user = User::where(fn ($q) => $q->whereRaw('LOWER(email) = ?', [strtolower($login)])->orWhere('username', $login))->lockForUpdate()->first();
                if (! $user || ! $user->password || ! Hash::check($data['password'], $user->password)) {
                    throw ValidationException::withMessages(['login' => 'Thông tin đăng nhập không đúng.']);
                }
                abort_unless($user->status === 'active', 403, 'Tài khoản đã bị khóa.');

                return UserPayload::session($user);
            });
        } catch (ValidationException $error) {
            RateLimiter::hit($key, 300);
            throw $error;
        }
        RateLimiter::clear($key);

        return response()->json(['data' => $session]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Đăng xuất thành công.']);
    }

    public function logoutAll(Request $request)
    {
        $request->user()->tokens()->delete();

        return response()->json(['message' => 'Đã đăng xuất tất cả thiết bị.']);
    }

    public function me(Request $request)
    {
        abort_unless($request->user()->status === 'active', 403, 'Tài khoản đã bị khóa.');

        return response()->json(['data' => UserPayload::make($request->user())]);
    }

    public function forgotPassword(Request $request, EmailService $mail)
    {
        $data = AccountValidation::validate($request, ['email' => 'required|email|max:255']);
        $email = strtolower(trim($data['email']));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->where('status', 'active')->first();
        if ($user) {
            DB::transaction(function () use ($user, $mail) {
                $user = User::lockForUpdate()->findOrFail($user->id);
                $last = PasswordResetOtp::where('user_id', $user->id)->latest('id')->first();
                // Uniform response for unknown addresses and cooldown; no account enumeration.
                if ($last?->last_sent_at?->gt(now()->subMinute())) {
                    return;
                }
                PasswordResetOtp::where('user_id', $user->id)->whereNull('used_at')->update(['used_at' => now()]);
                $otp = (string) random_int(100000, 999999);
                $record = PasswordResetOtp::create(['user_id' => $user->id, 'email' => $user->email, 'otp_hash' => Hash::make($otp),
                    'expires_at' => now()->addSeconds(60), 'attempts' => 0, 'max_attempts' => 5, 'last_sent_at' => now()]);
                $mail->otp($record, $otp, $user->name);
            });
        }

        return response()->json(['message' => 'Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu sẽ được gửi.']);
    }

    public function verifyOtp(Request $request)
    {
        $data = AccountValidation::validate($request, ['email' => 'required|email', 'otp' => 'required|digits:6']);

        return DB::transaction(function () use ($data) {
            $record = $this->challenge($data['email']);
            if (! $record || $record->verified_at || $record->expires_at->lte(now())) {
                return $this->invalidReset();
            }
            if ($record->attempts >= $record->max_attempts) {
                return response()->json(['message' => 'Đã vượt số lần thử. Hãy yêu cầu mã mới.'], 429);
            }
            if (! Hash::check($data['otp'], $record->otp_hash)) {
                $record->increment('attempts');

                return $this->invalidReset();
            }
            $token = Str::random(64);
            $record->update(['verified_at' => now(), 'reset_token_hash' => Hash::make($token), 'expires_at' => now()->addMinutes(15)]);

            return response()->json(['data' => ['reset_token' => $token, 'message' => 'OTP hợp lệ.']]);
        });
    }

    public function resetPassword(Request $request)
    {
        $data = AccountValidation::validate($request, ['email' => 'required|email', 'reset_token' => 'required|string|size:64', 'password' => ['required', 'string', 'max:128', new StrongPassword, 'confirmed'], 'password_confirmation' => 'required|string|max:128']);

        return DB::transaction(function () use ($data) {
            $record = $this->challenge($data['email']);
            if (! $record || ! $record->verified_at || $record->expires_at->lte(now()) || ! Hash::check($data['reset_token'], $record->reset_token_hash ?? '')) {
                return $this->invalidReset();
            }
            $user = User::lockForUpdate()->find($record->user_id);
            if (! $user || $user->status !== 'active') {
                return $this->invalidReset();
            }
            $user->update(['password' => $data['password']]);
            $user->tokens()->delete();
            PasswordResetOtp::where('user_id', $user->id)->whereNull('used_at')->update(['used_at' => now(), 'reset_token_hash' => null]);

            return response()->json(['message' => 'Đổi mật khẩu thành công. Hãy đăng nhập lại.']);
        });
    }

    private function challenge(string $email): ?PasswordResetOtp
    {
        User::whereRaw('LOWER(email) = ?', [strtolower($email)])->lockForUpdate()->first();

        return PasswordResetOtp::whereRaw('LOWER(email) = ?', [strtolower($email)])->whereNull('used_at')->latest('id')->lockForUpdate()->first();
    }

    private function invalidReset()
    {
        return response()->json(['message' => 'Mã xác thực hoặc phiên đặt lại không hợp lệ, đã dùng hoặc hết hạn.'], 422);
    }
}
