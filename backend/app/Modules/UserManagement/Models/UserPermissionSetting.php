<?php

namespace App\Modules\UserManagement\Models;

use Illuminate\Database\Eloquent\Model;

class UserPermissionSetting extends Model
{
    protected $fillable = ['user_id', 'permissions'];

    protected function casts(): array
    {
        return ['permissions' => 'array'];
    }
}
