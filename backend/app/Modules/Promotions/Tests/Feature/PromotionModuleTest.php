<?php

namespace App\Modules\Promotions\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use App\Modules\Promotions\Services\CouponCalculator;
use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PromotionModuleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $employee;

    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $this->admin = $this->makeUserWithRole('ADMIN');
        $this->employee = $this->makeUserWithRole('EMPLOYEE');
        $this->customer = $this->makeUserWithRole('CUSTOMER');
    }

    public function test_guest_is_rejected_from_admin_and_customer_promotion_endpoints(): void
    {
        $this->getJson('/api/v1/admin/promotions')->assertUnauthorized();
        $this->postJson('/api/v1/admin/promotions', [])->assertUnauthorized();
        $this->postJson('/api/v1/coupons/validate', ['code' => 'SALE10', 'subtotal' => 500000])->assertUnauthorized();
    }

    public function test_customer_cannot_manage_promotions_but_can_validate_coupons(): void
    {
        [$promo, $coupon] = $this->createPromoWithCoupon([
            'type' => 'percent',
            'value' => 20,
            'min_order_amount' => 300000,
            'max_discount_amount' => 100000,
        ], 'VIP20');

        Sanctum::actingAs($this->customer);

        // Forbidden on admin endpoints
        $this->getJson('/api/v1/admin/promotions')->assertForbidden();
        $this->postJson('/api/v1/admin/promotions', ['name' => 'Hack', 'type' => 'fixed', 'value' => 10000])->assertForbidden();
        $this->patchJson("/api/v1/admin/promotions/{$promo->id}/status")->assertForbidden();

        // Allowed on customer validation endpoint (case-insensitive + max_discount_amount cap)
        $this->postJson('/api/v1/coupons/validate', [
            'code' => 'vip20',
            'subtotal' => 1000000,
        ])->assertOk()->assertJson([
            'valid' => true,
            'code' => 'VIP20',
            'discount_amount' => 100000,
            'final_subtotal' => 900000,
        ]);

        // Below minimum order amount
        $this->postJson('/api/v1/coupons/validate', [
            'code' => $coupon->code,
            'subtotal' => 200000,
        ])->assertStatus(422)->assertJson(['valid' => false, 'discount_amount' => 0]);
    }

    public function test_employee_can_only_view_active_promotions_and_cannot_mutate_or_checkout_validate(): void
    {
        [$activePromo] = $this->createPromoWithCoupon(['name' => 'Active Promo'], 'ACTIVE10');
        [$pausedPromo] = $this->createPromoWithCoupon(['name' => 'Paused Promo', 'is_active' => false], 'PAUSED10');
        [$expiredPromo] = $this->createPromoWithCoupon([
            'name' => 'Expired Promo',
            'ends_at' => now()->subDay(),
        ], 'EXPIRED10');

        Sanctum::actingAs($this->employee);

        // Employee index only returns currently valid active promotions
        $res = $this->getJson('/api/v1/admin/promotions')->assertOk();
        $ids = collect($res->json('data'))->pluck('id')->all();
        $this->assertContains($activePromo->id, $ids);
        $this->assertNotContains($pausedPromo->id, $ids);
        $this->assertNotContains($expiredPromo->id, $ids);

        // Employee can show active promo, but cannot inspect paused/expired promo
        $this->getJson("/api/v1/admin/promotions/{$activePromo->id}")->assertOk();
        $this->getJson("/api/v1/admin/promotions/{$pausedPromo->id}")->assertForbidden();
        $this->getJson("/api/v1/admin/promotions/{$expiredPromo->id}")->assertForbidden();

        // Employee cannot create, update, toggle, or validate at customer checkout
        $this->postJson('/api/v1/admin/promotions', ['name' => 'Test', 'type' => 'fixed', 'value' => 10000])->assertForbidden();
        $this->putJson("/api/v1/admin/promotions/{$activePromo->id}", ['name' => 'Edited'])->assertForbidden();
        $this->patchJson("/api/v1/admin/promotions/{$activePromo->id}/status")->assertForbidden();
        $this->postJson("/api/v1/admin/promotions/{$activePromo->id}/coupons", ['code' => 'NEWCODE'])->assertForbidden();
        $this->postJson('/api/v1/coupons/validate', ['code' => 'ACTIVE10', 'subtotal' => 500000])->assertForbidden();
    }

    public function test_admin_can_crud_promotions_and_coupons_with_audit_logs(): void
    {
        Sanctum::actingAs($this->admin);

        // Admin cannot use customer-only coupon validation endpoint
        $this->postJson('/api/v1/coupons/validate', ['code' => 'ANY', 'subtotal' => 500000])->assertForbidden();

        $createRes = $this->postJson('/api/v1/admin/promotions', [
            'name' => 'Khai trương chi nhánh',
            'type' => 'percent',
            'value' => 15,
            'min_order_amount' => 400000,
            'max_discount_amount' => 120000,
            'usage_limit' => 50,
            'per_user_limit' => 2,
            'starts_at' => now()->subHour()->toIso8601String(),
            'ends_at' => now()->addDays(7)->toIso8601String(),
            'code' => 'grand15',
            'conditions' => [
                ['condition_type' => 'min_quantity', 'condition_value' => ['min_quantity' => 2]],
            ],
        ])->assertCreated();

        $promoId = $createRes->json('data.id');
        $this->assertSame('GRAND15', $createRes->json('data.coupons.0.code'));

        // Reject invalid percent > 100
        $this->postJson('/api/v1/admin/promotions', [
            'name' => 'Invalid',
            'type' => 'percent',
            'value' => 150,
            'code' => 'BAD150',
        ])->assertStatus(422);

        // Update
        $this->putJson("/api/v1/admin/promotions/{$promoId}", [
            'name' => 'Khai trương cập nhật',
            'value' => 12,
        ])->assertOk()->assertJsonPath('data.name', 'Khai trương cập nhật');

        // Pause & reactivate
        $this->patchJson("/api/v1/admin/promotions/{$promoId}/status", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        // Add extra coupon & toggle it
        $couponRes = $this->postJson("/api/v1/admin/promotions/{$promoId}/coupons", [
            'code' => 'extra12',
            'usage_limit' => 10,
        ])->assertCreated();
        $couponId = $couponRes->json('data.id');

        $this->patchJson("/api/v1/admin/coupons/{$couponId}/status", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->admin->id,
            'action' => 'promotion.created',
            'auditable_id' => $promoId,
        ]);
    }

    public function test_coupon_validation_rules_limits_and_order_reservation_release(): void
    {
        $calculator = app(CouponCalculator::class);

        // 1. Future promo
        $this->createPromoWithCoupon(['starts_at' => now()->addDay()], 'FUTURE10');
        $this->assertFalse($calculator->evaluate('FUTURE10', 500000)['valid']);

        // 2. Expired promo
        $this->createPromoWithCoupon(['ends_at' => now()->subMinute()], 'EXPIRED1');
        $this->assertFalse($calculator->evaluate('EXPIRED1', 500000)['valid']);

        // 3. Fixed discount clamped to subtotal
        $this->createPromoWithCoupon(['type' => 'fixed', 'value' => 500000], 'BIG500');
        $fixed = $calculator->evaluate('BIG500', 200000);
        $this->assertTrue($fixed['valid']);
        $this->assertSame(200000.0, $fixed['discount']);
        $this->assertSame(0.0, $fixed['final_subtotal']);

        // 4. Usage limit + reserve + release idempotency
        [$promo, $coupon] = $this->createPromoWithCoupon([
            'type' => 'fixed',
            'value' => 50000,
            'usage_limit' => 1,
            'per_user_limit' => 1,
        ], 'ONCE50');

        $order1 = $this->createOrder($this->customer->id, 'ORD-PROMO-1');
        $order2 = $this->createOrder($this->customer->id, 'ORD-PROMO-2');

        $calculator->reserveForOrder('ONCE50', $order1, 500000, $this->customer->id);
        $this->assertSame(1, $coupon->fresh()->used_count);
        $this->assertSame(1, $promo->fresh()->used_count);

        // Second order blocked when usage_limit = 1 is reached
        $this->expectException(ValidationException::class);
        try {
            $calculator->reserveForOrder('ONCE50', $order2, 500000, $this->customer->id);
        } finally {
            // Cancelling order1 releases usage once and idempotently
            $this->assertTrue($calculator->releaseForOrder($order1));
            $this->assertFalse($calculator->releaseForOrder($order1));
            $this->assertSame(0, $coupon->fresh()->used_count);
            $this->assertSame(0, $promo->fresh()->used_count);
        }
    }

    private function makeUserWithRole(string $roleName): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $roleId = Role::where('name', $roleName)->value('id');
        $user->roles()->sync([$roleId]);

        return $user;
    }

    private function createPromoWithCoupon(array $promoOverrides, string $code): array
    {
        $promo = Promotion::create(array_merge([
            'name' => 'Khuyến mãi test',
            'type' => 'percent',
            'value' => 10,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDays(5),
            'is_active' => true,
            'min_order_amount' => 0,
        ], $promoOverrides));

        $coupon = Coupon::create([
            'promotion_id' => $promo->id,
            'code' => strtoupper($code),
            'is_active' => true,
        ]);

        return [$promo, $coupon];
    }

    private function createOrder(int $userId, string $code): Order
    {
        return Order::create([
            'code' => $code,
            'user_id' => $userId,
            'customer_name' => 'Test User',
            'customer_phone' => '0900000000',
            'shipping_address' => ['line1' => '123 Test', 'city' => 'TP.HCM'],
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'cod',
            'subtotal' => 500000,
            'discount_amount' => 50000,
            'shipping_fee' => 0,
            'total' => 450000,
            'source' => 'online',
            'placed_at' => now(),
        ]);
    }
}
