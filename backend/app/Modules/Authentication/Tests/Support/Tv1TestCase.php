<?php

namespace App\Modules\Authentication\Tests\Support;

use App\Modules\Authentication\Models\User;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Tests\TestCase;

abstract class Tv1TestCase extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        foreach (['ADMIN', 'EMPLOYEE', 'CUSTOMER'] as $role) {
            Role::firstOrCreate(['name' => $role], ['display_name' => $role]);
        }
    }

    protected function person(string $role = 'CUSTOMER', array $data = []): User
    {
        $user = User::create($data + ['name' => 'Test user', 'username' => 'user_'.Str::random(8), 'email' => Str::uuid().'@example.test', 'password' => 'Password@123', 'status' => 'active']);
        $user->roles()->attach(Role::where('name', $role)->firstOrFail()->id);

        return $user;
    }

    protected function api(string $method, string $path, array $data = [], ?string $token = null)
    {
        $this->app['auth']->forgetGuards();

        return $this->json($method, '/api/v1'.$path, $data, $token ? ['Authorization' => 'Bearer '.$token] : ['Authorization' => '']);
    }

    protected function token(User $user): string
    {
        return $user->createToken('test')->plainTextToken;
    }
}
