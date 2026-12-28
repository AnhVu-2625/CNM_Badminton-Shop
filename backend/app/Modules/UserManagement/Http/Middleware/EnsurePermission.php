<?php

namespace App\Modules\UserManagement\Http\Middleware;

use App\Modules\UserManagement\Services\PermissionAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();
        abort_unless($user, 401, 'Vui lòng đăng nhập.');
        abort_unless($permissions && collect($permissions)->every(fn ($name) => app(PermissionAccess::class)->allows($user, $name)), 403, 'Bạn không có quyền thực hiện thao tác này.');

        return $next($request);
    }
}
