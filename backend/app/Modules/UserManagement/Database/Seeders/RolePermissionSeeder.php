<?php

namespace App\Modules\UserManagement\Database\Seeders;

use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Database\Seeder;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['name' => 'ADMIN', 'display_name' => 'Quản trị viên'],
            ['name' => 'EMPLOYEE', 'display_name' => 'Nhân viên'],
            ['name' => 'CUSTOMER', 'display_name' => 'Khách hàng'],
        ];
        foreach ($roles as $r) {
            Role::firstOrCreate(['name' => $r['name']], $r);
        }

        $perms = [
            ['name' => 'manage_products', 'display_name' => 'Quản lý sản phẩm', 'group' => 'catalog'],
            ['name' => 'approve_products', 'display_name' => 'Duyệt sản phẩm', 'group' => 'catalog'],
            ['name' => 'manage_inventory', 'display_name' => 'Quản lý kho', 'group' => 'inventory'],
            ['name' => 'manage_orders', 'display_name' => 'Quản lý đơn hàng', 'group' => 'orders'],
            ['name' => 'manage_users', 'display_name' => 'Quản lý người dùng', 'group' => 'users'],
            ['name' => 'manage_promotions', 'display_name' => 'Quản lý khuyến mãi', 'group' => 'promotions'],
            ['name' => 'view_reports', 'display_name' => 'Xem báo cáo', 'group' => 'reports'],
            ['name' => 'use_pos', 'display_name' => 'Sử dụng POS', 'group' => 'pos'],
        ];
        foreach ($perms as $p) {
            Permission::firstOrCreate(['name' => $p['name']], $p);
        }

        $admin = Role::where('name', 'ADMIN')->first();
        $employee = Role::where('name', 'EMPLOYEE')->first();
        $all = Permission::pluck('id')->all();
        $admin->permissions()->sync($all);
        $employee->permissions()->sync(Permission::whereIn('name', [
            'manage_products', 'manage_inventory', 'manage_orders', 'use_pos',
        ])->pluck('id')->all());
    }
}
