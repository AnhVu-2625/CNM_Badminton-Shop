<?php

namespace App\Modules\UserManagement\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Authentication\Rules\StrongPassword;
use App\Modules\Authentication\Services\AccountValidation;
use App\Modules\Authentication\Services\UserPayload;
use App\Modules\UserManagement\Models\Role;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $data = AccountValidation::validate($request, ['q' => 'nullable|string|max:120', 'role' => 'nullable|in:ADMIN,EMPLOYEE,CUSTOMER', 'status' => 'nullable|in:active,locked', 'per_page' => 'nullable|integer|min:1|max:50']);
        $query = User::with('roles:id,name,display_name')->orderByDesc('id');
        if ($search = $data['q'] ?? null) {
            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')->orWhere('email', 'like', '%'.$search.'%')->orWhere('username', 'like', '%'.$search.'%')->orWhere('phone', 'like', '%'.$search.'%'));
        }
        if ($role = $data['role'] ?? null) {
            $query->whereHas('roles', fn ($q) => $q->where('name', $role));
        }
        if ($status = $data['status'] ?? null) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate($data['per_page'] ?? 15)->through(fn (User $user) => UserPayload::make($user)));
    }

    public function roles()
    {
        return response()->json(['data' => Role::orderBy('id')->get(['id', 'name', 'display_name'])]);
    }

    public function show(int $id)
    {
        return response()->json(['data' => UserPayload::make(User::findOrFail($id))]);
    }

    public function store(Request $request)
    {
        return $this->save($request);
    }

    public function update(Request $request, int $id)
    {
        return $this->save($request, $id);
    }

    private function save(Request $request, ?int $id = null)
    {
        if ($request->has('email')) {
            $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        }
        $required = $id ? 'sometimes' : 'required';
        $data = AccountValidation::validate($request, [
            'name' => $required.'|string|max:120', 'email' => [$required, 'email', 'max:255', Rule::unique('users')->ignore($id)],
            'username' => ['nullable', 'alpha_dash:ascii', 'min:3', 'max:60', Rule::unique('users')->ignore($id)],
            'phone' => 'nullable|string|max:20', 'password' => [$id ? 'nullable' : 'required', 'required_with:password_confirmation', 'string', 'max:128', new StrongPassword, 'confirmed'],
            'password_confirmation' => 'required_with:password|nullable|string|max:128',
            'role' => $required.'|in:ADMIN,EMPLOYEE,CUSTOMER', 'status' => 'sometimes|in:active,locked',
        ]);
        $user = DB::transaction(function () use ($data, $id) {
            // Serialize mutations of the administrator set, including concurrent demotions/locks.
            Role::where('name', 'ADMIN')->lockForUpdate()->firstOrFail();
            $user = $id ? User::lockForUpdate()->findOrFail($id) : new User;
            $role = $data['role'] ?? $user->roleNames()[0] ?? 'CUSTOMER';
            $status = $data['status'] ?? ($user->exists ? $user->status : 'active');
            if ($id && ($status !== 'active' || $role !== 'ADMIN')) {
                $this->protectLastAdmin($user);
            }
            $roleChanged = $user->exists && $user->roleNames() !== [$role];
            $changes = collect($data)->except(['role', 'password_confirmation'])->all();
            if (empty($changes['password'])) {
                unset($changes['password']);
            }
            $user->fill($changes);
            $user->status = $status;
            $user->save();
            $roleId = Role::where('name', $role)->firstOrFail()->id;
            $user->roles()->sync([$roleId]);
            if ($roleChanged) {
                UserPermissionSetting::where('user_id', $user->id)->delete();
            }
            if ($id && ($roleChanged || ! empty($data['password']))) {
                $user->tokens()->delete();
            }
            if ($role === 'CUSTOMER') {
                $user->customerProfile()->firstOrCreate([]);
            }

            return $user->fresh();
        });

        return response()->json(['data' => UserPayload::make($user)], $id ? 200 : 201);
    }

    public function destroy(int $id)
    {
        DB::transaction(function () use ($id) {
            Role::where('name', 'ADMIN')->lockForUpdate()->firstOrFail();
            $user = User::lockForUpdate()->findOrFail($id);
            $this->protectLastAdmin($user);
            $user->tokens()->delete();
            $user->delete();
        });

        return response()->json(['message' => 'Đã xóa tài khoản.']);
    }

    private function protectLastAdmin(User $user): void
    {
        if ($user->status === 'active' && $user->hasRole('ADMIN')) {
            $others = User::where('status', 'active')->whereKeyNot($user->id)->whereHas('roles', fn ($q) => $q->where('name', 'ADMIN'))->exists();
            abort_unless($others, 422, 'Phải giữ ít nhất một Admin đang hoạt động.');
        }
    }
}
