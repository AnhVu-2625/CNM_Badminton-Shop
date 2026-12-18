<?php

namespace App\Modules\Authentication\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Wishlist;
use App\Modules\Authentication\Models\CustomerProfile;
use App\Modules\Authentication\Models\PasswordResetOtp;
use App\Modules\Authentication\Models\SocialAccount;
use App\Modules\Authentication\Models\User;
use App\Modules\Email\Mail\OtpMail;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|unique:users,email',
            'username' => 'nullable|string|max:60|unique:users,username',
            'phone' => 'nullable|string|max:20',
            'password' => 'required|string|min:8|confirmed',
        ]);
        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'username' => $data['username'] ?? null,
            'phone' => $data['phone'] ?? null,
            'password' => Hash::make($data['password']),
            'status' => 'active',
            'email_verified_at' => now(),
        ]);
        $roleId = Role::where('name', 'CUSTOMER')->value('id');
        if ($roleId) {
            $user->roles()->sync([$roleId]);
        }
        CustomerProfile::firstOrCreate(['user_id' => $user->id]);
        Wishlist::firstOrCreate(['user_id' => $user->id]);
        $token = $user->createToken('api')->plainTextToken;

        return response()->json(['data' => ['token' => $token, 'user' => $this->userPayload($user)]], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['login' => 'required|string', 'password' => 'required|string']);
        $user = User::where('email', $data['login'])->orWhere('username', $data['login'])->first();
        if (! $user || ! $user->password || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['login' => ['Thông tin đăng nhập không đúng.']]);
        }
        if ($user->status !== 'active') {
            return response()->json(['message' => 'Tài khoản đã bị khóa.'], 403);
        }
        $token = $user->createToken('api')->plainTextToken;

        return response()->json(['data' => ['token' => $token, 'user' => $this->userPayload($user)]]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Đăng xuất thành công.']);
    }

    public function me(Request $request)
    {
        return response()->json(['data' => $this->userPayload($request->user())]);
    }

    public function forgotPassword(Request $request)
    {
        $data = $request->validate(['email' => 'required|email']);
        $user = User::where('email', $data['email'])->first();
        if ($user) {
            $last = PasswordResetOtp::where('email', $data['email'])->latest()->first();
            if ($last && $last->last_sent_at && $last->last_sent_at->gt(now()->subSeconds(60))) {
                return response()->json(['message' => 'Vui lòng đợi trước khi gửi lại OTP.'], 429);
            }
            $otp = (string) random_int(100000, 999999);
            PasswordResetOtp::create([
                'user_id' => $user->id, 'email' => $data['email'], 'otp_hash' => Hash::make($otp),
                'expires_at' => now()->addMinutes(10), 'attempts' => 0, 'max_attempts' => 5, 'last_sent_at' => now(),
            ]);
            try {
                Mail::to($data['email'])->send(new OtpMail($otp, $user->name));
            } catch (\Throwable $e) { /* mailer may be unconfigured locally */
            }
        }

        return response()->json(['message' => 'Nếu email tồn tại, OTP đã được gửi.']);
    }

    public function verifyOtp(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'otp' => 'required|string']);
        $rec = PasswordResetOtp::where('email', $data['email'])->whereNull('used_at')->latest()->first();
        if (! $rec || $rec->expires_at->isPast()) {
            return response()->json(['message' => 'OTP không hợp lệ hoặc đã hết hạn.'], 422);
        }
        if ($rec->attempts >= $rec->max_attempts) {
            return response()->json(['message' => 'Bạn đã nhập sai quá số lần cho phép.'], 429);
        }
        if (! Hash::check($data['otp'], $rec->otp_hash)) {
            $rec->increment('attempts');

            return response()->json(['message' => 'OTP không đúng.'], 422);
        }
        $resetToken = Str::random(64);
        $rec->update(['otp_hash' => Hash::make($resetToken), 'expires_at' => now()->addMinutes(15), 'attempts' => 0]);

        return response()->json(['data' => ['reset_token' => $resetToken, 'message' => 'OTP hợp lệ.']]);
    }

    public function resetPassword(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'reset_token' => 'required|string', 'password' => 'required|string|min:8|confirmed']);
        $rec = PasswordResetOtp::where('email', $data['email'])->whereNull('used_at')->latest()->first();
        if (! $rec || $rec->expires_at->isPast() || ! Hash::check($data['reset_token'], $rec->otp_hash)) {
            return response()->json(['message' => 'Phiên đặt lại mật khẩu không hợp lệ.'], 422);
        }
        $user = User::where('email', $data['email'])->first();
        if (! $user) {
            return response()->json(['message' => 'Không tìm thấy tài khoản.'], 404);
        }
        $user->update(['password' => Hash::make($data['password'])]);
        $rec->update(['used_at' => now()]);
        $user->tokens()->delete();

        return response()->json(['message' => 'Đổi mật khẩu thành công.']);
    }

    public function socialRedirect(string $provider)
    {
        abort_unless(in_array($provider, ['google', 'facebook']), 404);
        $driver = Socialite::driver($provider)->stateless();
        if ($provider === 'google') {
            $driver = $driver->with(['prompt' => 'select_account']);
        }

        return $driver->redirect();
    }

    public function socialCallback(string $provider)
    {
        abort_unless(in_array($provider, ['google', 'facebook']), 404);
        try {
            $social = Socialite::driver($provider)->stateless()->user();
        } catch (\Throwable $e) {
            return redirect(config('app.frontend_url').'/login?error=social_failed');
        }
        $email = $social->getEmail();
        $account = SocialAccount::where('provider', $provider)->where('provider_user_id', $social->getId())->first();
        $user = $account?->user;
        if (! $user && $email) {
            $user = User::where('email', $email)->first();
        }
        if (! $user) {
            $user = User::create([
                'name' => $social->getName() ?: ($social->getNickname() ?: 'User'),
                'email' => $email ?: ($provider.'_'.$social->getId().'@example.local'),
                'password' => null, 'status' => 'active', 'email_verified_at' => now(),
                'avatar' => $social->getAvatar(),
            ]);
            $roleId = Role::where('name', 'CUSTOMER')->value('id');
            if ($roleId) {
                $user->roles()->sync([$roleId]);
            }
            CustomerProfile::firstOrCreate(['user_id' => $user->id]);
            Wishlist::firstOrCreate(['user_id' => $user->id]);
        }
        if ($user->status !== 'active') {
            return redirect(config('app.frontend_url').'/login?error=locked');
        }
        SocialAccount::updateOrCreate(
            ['provider' => $provider, 'provider_user_id' => $social->getId()],
            ['user_id' => $user->id, 'provider_email' => $email]
        );
        $token = $user->createToken('api')->plainTextToken;

        return redirect(config('app.frontend_url').'/auth/callback?token='.$token);
    }

    private function userPayload(User $user): array
    {
        $user->loadMissing('roles:id,name,display_name');

        return [
            'id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'username' => $user->username,
            'phone' => $user->phone, 'avatar' => $user->avatar, 'status' => $user->status,
            'roles' => $user->roles->pluck('name')->values(),
        ];
    }
}
