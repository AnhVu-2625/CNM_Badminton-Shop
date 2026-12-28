<?php

namespace App\Modules\UserManagement\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\UserPermissionSetting;

class PermissionAccess
{
    // Employee overrides can only grant these business permissions, never account administration.
    public const ASSIGNABLE = ['manage_products', 'manage_inventory', 'manage_orders', 'manage_promotions', 'view_reports', 'use_pos'];

    public function effective(User $user): array
    {
        if ($user->trashed() || $user->status !== 'active') {
            return [];
        }
        if ($user->hasRole('ADMIN')) {
            return Permission::orderBy('name')->pluck('name')->all();
        }
        if (! $user->hasRole('EMPLOYEE')) {
            return [];
        }
        $setting = UserPermissionSetting::where('user_id', $user->id)->first();
        $names = $setting ? $setting->permissions : Permission::whereHas('roles', fn ($q) => $q->where('name', 'EMPLOYEE'))->pluck('name')->all();
        $allowed = Permission::whereIn('name', self::ASSIGNABLE)->pluck('name')->all();
        $result = array_values(array_unique(array_intersect($names, $allowed)));
        sort($result);

        return $result;
    }

    public function allows(User $user, string $permission): bool
    {
        return in_array($permission, $this->effective($user), true);
    }
}
