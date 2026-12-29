<?php

namespace App\Modules\UserManagement\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use App\Modules\UserManagement\Services\PermissionAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PermissionController extends Controller
{
    public function mine(Request $request, PermissionAccess $access)
    {
        return response()->json(['data' => $access->effective($request->user())]);
    }

    public function index()
    {
        return response()->json(['data' => Permission::whereIn('name', PermissionAccess::ASSIGNABLE)->orderBy('group')->orderBy('id')->get(['name', 'display_name', 'group'])]);
    }

    public function show(int $id, PermissionAccess $access)
    {
        $user = User::findOrFail($id);

        return response()->json(['data' => $this->payload($user, $access)]);
    }

    public function update(Request $request, int $id, PermissionAccess $access)
    {
        $data = $request->validate(['permissions' => 'present|array|max:6', 'permissions.*' => ['required', 'string', 'distinct', Rule::in(PermissionAccess::ASSIGNABLE), Rule::exists('permissions', 'name')]], [
            'permissions.present' => 'Vui lòng gửi danh sách quyền.', 'permissions.array' => 'Danh sách quyền không hợp lệ.',
            'permissions.*.in' => 'Quyền được chọn không được phép gán cho nhân viên.', 'permissions.*.exists' => 'Quyền chưa được cấu hình.',
        ]);
        $user = DB::transaction(function () use ($id, $data) {
            // Same lock order as account role changes, preventing stale grants during a demotion.
            Role::where('name', 'ADMIN')->lockForUpdate()->firstOrFail();
            $user = User::lockForUpdate()->findOrFail($id);
            abort_unless($user->hasRole('EMPLOYEE') && ! $user->hasRole('ADMIN'), 422, 'Chỉ có thể gán quyền chi tiết cho nhân viên.');
            $names = $data['permissions'];
            sort($names);
            $setting = UserPermissionSetting::firstOrNew(['user_id' => $id]);
            $changed = ! $setting->exists || $setting->permissions !== $names;
            $setting->permissions = $names;
            $setting->save();
            if ($changed) {
                $user->tokens()->delete();
            }

            return $user;
        });

        return response()->json(['message' => 'Đã lưu quyền. Nhân viên cần đăng nhập lại nếu quyền thay đổi.', 'data' => $this->payload($user, $access)]);
    }

    private function payload(User $user, PermissionAccess $access): array
    {
        return ['user_id' => $user->id, 'permissions' => $access->effective($user),
            'assigned_permissions' => UserPermissionSetting::where('user_id', $user->id)->value('permissions'),
            'editable' => $user->hasRole('EMPLOYEE') && ! $user->hasRole('ADMIN')];
    }
}
