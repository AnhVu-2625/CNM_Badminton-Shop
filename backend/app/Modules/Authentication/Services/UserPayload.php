<?php

namespace App\Modules\Authentication\Services;

use App\Modules\Authentication\Models\User;

class UserPayload
{
    public static function make(User $user): array
    {
        $user->loadMissing('roles:id,name,display_name');

        return $user->only('id', 'name', 'email', 'username', 'phone', 'avatar', 'status') + ['roles' => $user->roles->pluck('name')->values()];
    }

    public static function session(User $user): array
    {
        return ['token' => $user->createToken('api', ['*'], now()->addDays(7))->plainTextToken, 'user' => self::make($user)];
    }
}
