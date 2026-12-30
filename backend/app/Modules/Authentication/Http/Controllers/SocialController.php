<?php

namespace App\Modules\Authentication\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\AuthHandoff;
use App\Modules\Authentication\Models\CustomerProfile;
use App\Modules\Authentication\Models\SocialAccount;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Services\UserPayload;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

class SocialController extends Controller
{
    public function providers()
    {
        $data = [];
        foreach (['google', 'facebook'] as $provider) {
            $data[$provider] = $this->configured($provider);
        }

        // OAuth needs encrypted session cookies in addition to provider credentials.
        // Expose readiness only; never return keys or exception messages to clients.
        try {
            app('encrypter');
            $sessionEncryptionReady = true;
        } catch (\RuntimeException) {
            $sessionEncryptionReady = false;
        }

        return response()->json([
            'data' => $data,
            'meta' => ['session_encryption_ready' => $sessionEncryptionReady],
        ]);
    }

    public function link(Request $request, string $provider)
    {
        abort_unless($this->configured($provider), 503, 'Nhà cung cấp chưa được cấu hình.');
        $code = $this->ticket($request->user(), 'link', $provider);

        return response()->json(['data' => ['url' => url('/api/v1/auth/'.$provider.'/redirect').'?link_code='.$code]]);
    }

    public function redirect(Request $request, string $provider)
    {
        if (! $this->configured($provider)) {
            return $this->failed('social_unavailable');
        }
        $request->session()->forget(['auth_link_user', 'auth_client_state']);
        if (! $request->filled('link_code')) {
            $data = $request->validate(['client_state' => 'required|string|min:20|max:128']);
            $request->session()->put('auth_client_state', $data['client_state']);
        }
        if ($request->filled('link_code')) {
            $userId = DB::transaction(function () use ($request, $provider) {
                $ticket = AuthHandoff::where('token_hash', hash('sha256', (string) $request->query('link_code')))->where('kind', 'link')->where('provider', $provider)->lockForUpdate()->first();
                abort_unless($ticket && ! $ticket->used_at && $ticket->expires_at->isFuture(), 422, 'Yêu cầu liên kết hết hạn.');
                $ticket->update(['used_at' => now()]);

                return $ticket->user_id;
            });
            $request->session()->put('auth_link_user', $userId);
        }
        // Stateful Socialite validates the browser session's OAuth state on callback.
        $driver = Socialite::driver($provider);

        return ($provider === 'google' ? $driver->with(['prompt' => 'select_account']) : $driver)->redirect();
    }

    public function callback(Request $request, string $provider)
    {
        if (! $this->configured($provider)) {
            return $this->failed('social_unavailable');
        }
        $linkId = $request->session()->pull('auth_link_user');
        $clientState = $request->session()->pull('auth_client_state');
        try {
            $identity = Socialite::driver($provider)->user();
            if (! $linkId && ! $clientState) {
                return $this->failed('social_failed');
            }
            if (! $identity->getId()) {
                return $this->failed('social_failed');
            }
            $email = strtolower((string) $identity->getEmail());
            $account = SocialAccount::where('provider', $provider)->where('provider_user_id', $identity->getId())->first();
            $user = DB::transaction(function () use ($linkId, $account, $identity, $provider, $email) {
                if ($linkId) {
                    $user = User::lockForUpdate()->findOrFail($linkId);
                    abort_unless(! $account || $account->user_id === $user->id, 409);
                } elseif ($account) {
                    $user = User::findOrFail($account->user_id);
                } else {
                    abort_unless(filter_var($email, FILTER_VALIDATE_EMAIL), 422);
                    // Never merge an existing password/admin account solely on matching provider email.
                    abort_if(User::withTrashed()->whereRaw('LOWER(email) = ?', [$email])->exists(), 409);
                    if ($provider === 'google') {
                        abort_unless(filter_var($identity->user['email_verified'] ?? $identity->user['verified_email'] ?? false, FILTER_VALIDATE_BOOLEAN), 422);
                    }
                    $user = User::create(['name' => Str::limit($identity->getName() ?: 'Khách hàng', 120, ''), 'email' => $email, 'status' => 'active', 'password' => null]);
                    $role = Role::firstOrCreate(['name' => 'CUSTOMER'], ['display_name' => 'Khách hàng']);
                    $user->roles()->attach($role->id);
                    CustomerProfile::firstOrCreate(['user_id' => $user->id]);
                }
                abort_unless($user->status === 'active', 403);
                $linked = SocialAccount::firstOrCreate(['provider' => $provider, 'provider_user_id' => $identity->getId()], ['user_id' => $user->id, 'provider_email' => $email ?: null]);
                abort_unless($linked->user_id === $user->id, 409);

                return $user;
            });
            if ($linkId) {
                return redirect(config('app.frontend_url').'/account?linked=1');
            }

            // Only a short-lived, single-use code enters a URL fragment; API bearer tokens never enter URLs.
            return redirect(config('app.frontend_url').'/auth/callback#code='.$this->ticket($user, 'login', $provider).'&state='.rawurlencode($clientState));
        } catch (Throwable) {
            return $this->failed('social_failed');
        }
    }

    public function exchange(Request $request)
    {
        $data = $request->validate(['code' => 'required|string|size:64']);

        return DB::transaction(function () use ($data) {
            $ticket = AuthHandoff::where('token_hash', hash('sha256', $data['code']))->where('kind', 'login')->lockForUpdate()->first();
            abort_unless($ticket && ! $ticket->used_at && $ticket->expires_at->isFuture(), 422, 'Phiên đăng nhập hết hạn hoặc đã dùng.');
            $user = User::lockForUpdate()->findOrFail($ticket->user_id);
            abort_unless($user->status === 'active', 403);
            $ticket->update(['used_at' => now()]);

            return response()->json(['data' => UserPayload::session($user)]);
        });
    }

    private function ticket(User $user, string $kind, ?string $provider): string
    {
        $code = Str::random(64);
        AuthHandoff::create(['token_hash' => hash('sha256', $code), 'user_id' => $user->id, 'kind' => $kind, 'provider' => $provider, 'expires_at' => now()->addMinutes(2)]);

        return $code;
    }

    private function configured(string $provider): bool
    {
        return in_array($provider, ['google', 'facebook'], true) && config('services.'.$provider.'.client_id') && config('services.'.$provider.'.client_secret') && config('services.'.$provider.'.redirect');
    }

    private function failed(string $error)
    {
        return redirect(config('app.frontend_url').'/login?error='.$error);
    }
}
