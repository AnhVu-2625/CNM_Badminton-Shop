<?php

namespace App\Modules\Orders\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Exceptions\OrderException;
use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Builder;

/** Who may see and process which order. Admins: all. Employees with manage_orders: their own and unassigned ones. */
class OrderAccess
{
    public const PERMISSION = 'manage_orders';

    public function requireActive(User $user): void
    {
        if ($user->status !== 'active') {
            throw new OrderException('ACCOUNT_LOCKED', 'Tài khoản đã bị khóa.', 403);
        }
    }

    public function requireStaff(User $user): void
    {
        $this->requireActive($user);
        if (! $user->hasRole('ADMIN') && ! $user->hasPermission(self::PERMISSION)) {
            throw new OrderException('PERMISSION_DENIED', 'Bạn chưa được cấp quyền xử lý đơn hàng.', 403);
        }
    }

    public function requireAdmin(User $user): void
    {
        $this->requireActive($user);
        if (! $user->hasRole('ADMIN')) {
            throw new OrderException('ADMIN_ONLY', 'Chỉ Admin được thực hiện thao tác này.', 403);
        }
    }

    public function visibleTo(User $user): Builder
    {
        return Order::query()->when(! $user->hasRole('ADMIN'), fn ($query) => $query
            ->where(fn ($q) => $q->whereNull('assigned_to')->orWhere('assigned_to', $user->id)));
    }

    public function requireOrder(User $user, Order $order): void
    {
        if (! $user->hasRole('ADMIN') && $order->assigned_to !== null && $order->assigned_to !== $user->id) {
            throw new OrderException('NOT_ASSIGNED', 'Đơn này đã được phân công cho nhân viên khác.', 403);
        }
    }

    /** Employees who can be given an order. */
    public function staff(): Builder
    {
        $ids = User::where('status', 'active')->whereHas('roles', fn ($role) => $role->where('name', 'EMPLOYEE'))
            ->get()->filter(fn (User $user) => $user->hasPermission(self::PERMISSION))->pluck('id');

        return User::whereIn('id', $ids);
    }
}
