<?php

namespace App\Modules\Authentication\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\CustomerProfile;
use App\Modules\Authentication\Models\RegistrationRequest;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Rules\StrongPassword;
use App\Modules\Authentication\Services\AccountValidation;
use App\Modules\Authentication\Services\UserPayload;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RegistrationController extends Controller
{
    public function store(Request $request, EmailService $mail)
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        $data = AccountValidation::validate($request, [
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:255|unique:users,email',
            'username' => 'nullable|alpha_dash:ascii|min:3|max:60|unique:users,username',
            'phone' => 'nullable|string|max:20',
            'password' => ['required', 'string', 'max:128', new StrongPassword, 'confirmed'], 'password_confirmation' => 'required|string|max:128',
        ]);

        $response = DB::transaction(function () use ($data, $mail) {
            // A unique email row serializes parallel signup and resend requests.
            $row = RegistrationRequest::firstOrCreate(['email' => $data['email']]);
            $row = RegistrationRequest::lockForUpdate()->findOrFail($row->id);
            if ($this->cooldown($row)) {
                return $this->wait($row);
            }
            $profile = $data;
            unset($profile['password_confirmation']);
            $profile['password'] = Hash::make($profile['password']);
            $row->profile = $profile;

            return $this->send($row, $mail);
        });

        return $this->withDeliveryStatus($response);
    }

    public function resend(Request $request, EmailService $mail)
    {
        $data = $this->challengeData($request);

        $response = DB::transaction(function () use ($data, $mail) {
            $row = $this->challenge($data);
            if (! $row || $row->used_at || ! $row->profile) {
                return $this->invalid();
            }
            if ($this->cooldown($row)) {
                return $this->wait($row);
            }

            return $this->send($row, $mail);
        });

        return $this->withDeliveryStatus($response);
    }

    public function verify(Request $request, EmailService $mail)
    {
        $data = $this->challengeData($request, true);
        try {
            return DB::transaction(function () use ($data, $mail) {
                $row = $this->challenge($data);
                if (! $row || $row->used_at || ! $row->otp_hash || ! $row->profile || $row->expires_at->lte(now())) {
                    return $this->invalid();
                }
                if ($row->attempts >= 5) {
                    return response()->json(['message' => 'Đã vượt số lần nhập sai. Hãy yêu cầu mã mới.'], 429);
                }
                if (! Hash::check($data['otp'], $row->otp_hash)) {
                    $row->increment('attempts');

                    return $this->invalid();
                }
                $profile = $row->profile;
                // Email/username can have been claimed while the customer was reading the email.
                Validator::make($profile, ['email' => 'unique:users,email', 'username' => 'nullable|unique:users,username'])->validate();
                $user = User::create($profile + ['status' => 'active', 'email_verified_at' => now()]);
                $role = Role::firstOrCreate(['name' => 'CUSTOMER'], ['display_name' => 'Khách hàng']);
                $user->roles()->attach($role->id);
                CustomerProfile::firstOrCreate(['user_id' => $user->id]);
                $row->update(['used_at' => now(), 'profile' => null, 'otp_hash' => null, 'challenge_hash' => null]);
                $mail->welcome($user);

                return response()->json(['data' => UserPayload::session($user)], 201);
            });
        } catch (QueryException $error) {
            if (in_array((string) $error->getCode(), ['23505', '23000'])) {
                throw ValidationException::withMessages(['email' => 'Email hoặc tên đăng nhập đã được sử dụng. Hãy quay lại sửa thông tin.']);
            }
            throw $error;
        }
    }

    private function withDeliveryStatus(JsonResponse $response): JsonResponse
    {
        if ($response->getStatusCode() !== 202) {
            return $response;
        }
        // Sync delivery runs after commit. Read its result only after the transaction returns.
        $body = $response->getData(true);
        $hash = hash('sha256', $body['data']['challenge']);
        $registration = RegistrationRequest::where('email', $body['data']['email'])->where('challenge_hash', $hash)->first();
        $delivery = $registration ? EmailDelivery::where('event_key', 'registration:'.$registration->id.':'.$hash)->first() : null;
        $body['data']['delivery_status'] = $delivery?->status ?? 'pending';
        if ($body['data']['delivery_status'] === 'failed') {
            $body['message'] = 'Chưa gửi được email xác minh. Vui lòng chờ rồi gửi lại mã. Tài khoản chưa được tạo.';
        } elseif ($body['data']['delivery_status'] === 'sent') {
            $body['message'] = 'Đã gửi mã xác minh. Hãy kiểm tra email để hoàn tất đăng ký.';
        }

        return $response->setData($body);
    }

    private function challengeData(Request $request, bool $otp = false): array
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);

        return AccountValidation::validate($request, ['email' => 'required|email|max:255', 'challenge' => 'required|string|size:64'] + ($otp ? ['otp' => 'required|digits:6'] : []));
    }

    private function challenge(array $data): ?RegistrationRequest
    {
        return RegistrationRequest::where('email', $data['email'])->where('challenge_hash', hash('sha256', $data['challenge']))->lockForUpdate()->first();
    }

    private function send(RegistrationRequest $row, EmailService $mail)
    {
        $challenge = Str::random(64);
        $otp = (string) random_int(100000, 999999);
        $row->fill(['challenge_hash' => hash('sha256', $challenge), 'otp_hash' => Hash::make($otp),
            'attempts' => 0, 'expires_at' => now()->addSeconds(60), 'last_sent_at' => now(), 'used_at' => null])->save();
        $mail->registrationOtp($row, $otp);

        return response()->json(['message' => 'Đã tiếp nhận yêu cầu gửi mã xác minh. Nhập mã trong email để hoàn tất đăng ký.',
            'data' => ['email' => $row->email, 'challenge' => $challenge, 'expires_in' => 60, 'resend_after' => 60]], 202);
    }

    private function cooldown(RegistrationRequest $row): bool
    {
        return $row->last_sent_at?->gt(now()->subMinute()) ?? false;
    }

    private function wait(RegistrationRequest $row)
    {
        $seconds = max(1, 60 - (int) $row->last_sent_at->diffInSeconds(now()));

        return response()->json(['message' => 'Vui lòng chờ trước khi yêu cầu mã mới.', 'retry_after' => $seconds], 429)->header('Retry-After', (string) $seconds);
    }

    private function invalid()
    {
        return response()->json(['message' => 'Mã xác minh hoặc phiên đăng ký không hợp lệ, đã dùng hoặc hết hạn.'], 422);
    }
}
