<?php

namespace App\Modules\Authentication\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Rules\StrongPassword;
use App\Modules\Authentication\Services\AccountValidation;
use App\Modules\Authentication\Services\UserPayload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        return response()->json(['data' => UserPayload::make($request->user()) + ['addresses' => $request->user()->addresses()->orderByDesc('is_default')->orderBy('id')->get(),
            'social_accounts' => $request->user()->socialAccounts()->get(['id', 'provider', 'provider_email'])]]);
    }

    public function update(Request $request)
    {
        $data = AccountValidation::validate($request, ['name' => 'required|string|max:120', 'phone' => 'nullable|string|max:20',
            'username' => ['nullable', 'alpha_dash:ascii', 'min:3', 'max:60', Rule::unique('users')->ignore($request->user()->id)]]);
        $request->user()->update($data);

        return response()->json(['data' => UserPayload::make($request->user()->fresh())]);
    }

    public function password(Request $request)
    {
        $data = AccountValidation::validate($request, ['current_password' => 'required|string', 'password' => ['required', 'string', 'max:128', new StrongPassword, 'confirmed'], 'password_confirmation' => 'required|string|max:128']);
        abort_unless($request->user()->password && Hash::check($data['current_password'], $request->user()->password), 422, 'Mật khẩu hiện tại không đúng.');
        DB::transaction(function () use ($request, $data) {
            $request->user()->update(['password' => $data['password']]);
            $request->user()->tokens()->delete();
        });

        return response()->json(['message' => 'Đã đổi mật khẩu và đăng xuất các thiết bị.']);
    }

    public function storeAddress(Request $request)
    {
        return $this->address($request);
    }

    public function updateAddress(Request $request, int $id)
    {
        return $this->address($request, $id);
    }

    private function address(Request $request, ?int $id = null)
    {
        $data = AccountValidation::validate($request, ['receiver_name' => 'required|string|max:120', 'phone' => 'required|string|max:20', 'line1' => 'required|string|max:255',
            'line2' => 'nullable|string|max:255', 'ward' => 'nullable|string|max:100', 'district' => 'nullable|string|max:100', 'city' => 'required|string|max:100', 'is_default' => 'sometimes|boolean']);
        $row = DB::transaction(function () use ($request, $data, $id) {
            $user = User::lockForUpdate()->findOrFail($request->user()->id);
            $row = $id ? $user->addresses()->findOrFail($id) : $user->addresses()->make();
            if ($data['is_default'] ?? false) {
                $user->addresses()->update(['is_default' => false]);
            }
            $row->fill($data)->save();
            $this->ensureDefault($user);

            return $row->fresh();
        });

        return response()->json(['data' => $row], $id ? 200 : 201);
    }

    public function deleteAddress(Request $request, int $id)
    {
        DB::transaction(function () use ($request, $id) {
            $user = User::lockForUpdate()->findOrFail($request->user()->id);
            $user->addresses()->findOrFail($id)->delete();
            $this->ensureDefault($user);
        });

        return response()->json(['message' => 'Đã xóa địa chỉ.']);
    }

    private function ensureDefault($user): void
    {
        if (! $user->addresses()->where('is_default', true)->exists()) {
            $user->addresses()->orderBy('id')->first()?->update(['is_default' => true]);
        }
    }
}
