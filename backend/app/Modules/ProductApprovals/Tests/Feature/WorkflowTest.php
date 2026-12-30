<?php

namespace App\Modules\ProductApprovals\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\ProductApprovals\Models\ProductApprovalHistory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class WorkflowTest extends TestCase
{
    use RefreshDatabase;

    const ROOT = '/api/v1/admin/product-approvals';

    const CATALOG = '/api/v1/admin/products';

    private Product $p;

    private array $data;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::getDriverName() !== 'pgsql' || ! str_starts_with(DB::getDatabaseName(), 'm14_check_')) {
            $this->markTestSkipped();
        }
        $this->seed();
        $this->p = Product::where('sku', 'VOT-YX-100ZZ')->firstOrFail();
        $this->data = ['name' => 'Vợt kiểm thử', 'sku' => 'TEST-M03', 'category_id' => $this->p->category_id, 'brand_id' => $this->p->brand_id, 'base_price' => 100000, 'variants' => [['sku' => 'TEST-M03-A', 'price' => 120000]]];
        $this->login('staff');
    }

    private function login($who)
    {
        $user = User::where('username', $who)->firstOrFail();
        $this->actingAs($user, 'sanctum');

        return $user;
    }

    private function submit($type = 'create', $changes = null)
    {
        return $this->postJson(self::ROOT, ['type' => $type, 'reason' => 'Đề xuất', 'proposed_data' => $changes ?? $this->data, 'product_id' => $type === 'create' ? null : $this->p->id, 'status' => 'approved', 'submitted_by' => 1, 'old_data' => ['name' => 'fake']])->assertCreated()->assertJsonPath('data.status', 'pending')->json('data.id');
    }

    public function test_review_retry_and_create()
    {
        $id = $this->submit();
        $path = self::ROOT."/$id";
        $this->assertDatabaseMissing('products', ['sku' => 'TEST-M03']);
        $this->postJson("$path/approve")->assertForbidden();
        $this->login('admin');
        $this->getJson(self::ROOT.'?q=TEST-M03&type=create&status=pending&per_page=1')->assertOk()->assertJsonPath('data.0.id', $id);
        $this->postJson("$path/cancel")->assertForbidden();
        $this->postJson("$path/reject", ['reason' => ' '])->assertUnprocessable();
        $this->postJson("$path/reject", ['reason' => 'Sửa giá'])->assertOk()->assertJsonPath('data.reason', 'Đề xuất');
        $this->postJson("$path/approve")->assertUnprocessable();
        $this->assertDatabaseMissing('products', ['sku' => 'TEST-M03']);
        $this->login('staff');
        $this->getJson($path)->assertJsonPath('data.feedback.note', 'Sửa giá');
        $this->data['base_price'] = 123000;
        $this->postJson("$path/resubmit", ['reason' => 'Giá mới', 'proposed_data' => $this->data])->assertOk();
        $this->login('admin');
        $pid = $this->postJson("$path/approve", ['note' => 'Đạt'])->assertOk()->json('data.product_id');
        $this->assertDatabaseHas('products', ['id' => $pid, 'base_price' => 123000]);
        $this->assertEquals(0, Product::find($pid)->variants->first()->inventory->quantity);
        $this->postJson("$path/approve")->assertUnprocessable();
        $this->postJson("$path/reject", ['reason' => 'Không'])->assertUnprocessable();
        $this->assertSame(['submitted', 'rejected', 'resubmitted', 'approved'], array_column($this->getJson($path)->json('data.histories'), 'action'));
    }

    public function test_update_and_stop_preserve_stock_and_specs()
    {
        $p = $this->p;
        $variant = $p->variants->first();
        $stock = $variant->inventory->toArray();
        $before = DB::table('racket_specs')->where('product_id', $p->id)->first();
        $url = self::CATALOG.'/'.$p->id;
        $input = ['reason' => 'Giá mới', 'name' => 'Tên mới', 'variants' => [['id' => $variant->id, 'sku' => $variant->sku, 'price' => 870000]]];
        $id = $this->putJson($url, $input)->assertStatus(202)->assertJsonPath('data.old_data.name', $p->name)->json('data.id');
        $this->assertEquals($p->name, $p->fresh()->name);
        $this->login('admin');
        $this->postJson(self::ROOT."/$id/approve")->assertOk();
        $this->assertEquals('Tên mới', $p->fresh()->name);
        $this->assertEquals(870000, $variant->fresh()->price);
        $this->login('staff');
        $id = $this->deleteJson($url, ['reason' => 'Ngừng bán'])->assertStatus(202)->json('data.id');
        $this->assertEquals('active', $p->fresh()->status);
        $this->login('admin');
        $this->postJson(self::ROOT."/$id/approve")->assertOk();
        $this->assertEquals('inactive', $p->fresh()->status);
        $this->getJson('/api/v1/products/'.$p->slug)->assertNotFound();
        $this->assertEquals($stock, $variant->fresh()->inventory->toArray());
        $this->assertEquals($before, DB::table('racket_specs')->where('product_id', $p->id)->first());
        $this->assertSame($p->variants->count(), $p->fresh()->variants->count());
    }

    public function test_cancel_ownership_and_validation()
    {
        $p = $this->p;
        foreach ([['base_price' => 0], ['sku' => $p->sku], ['category_id' => -1], ['brand_id' => -2], ['variants' => [['quantity' => 999] + $this->data['variants'][0]]], ['variants' => [['id' => 1] + $this->data['variants'][0]]], ['status' => 'active']] as $bad) {
            $this->postJson(self::CATALOG, $bad + $this->data + ['reason' => 'Test'])->assertUnprocessable();
        }
        $this->postJson(self::ROOT, ['type' => 'update', 'product_id' => $p->id, 'proposed_data' => ['variants' => [['id' => DB::table('product_variants')->where('product_id', '!=', $p->id)->value('id')] + $this->data['variants'][0]]], 'reason' => 'Test'])->assertUnprocessable();
        $id = $this->postJson(self::CATALOG, $this->data + ['reason' => 'Hợp lệ'])->assertStatus(202)->json('data.id');
        $path = self::ROOT."/$id";
        $other = $this->login('customer');
        $this->getJson($path)->assertForbidden();
        $other->roles()->attach(DB::table('roles')->where('name', 'EMPLOYEE')->value('id'));
        $other->unsetRelation('roles');
        $this->getJson(self::ROOT.'?q=TEST-M03')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($path)->assertForbidden();
        foreach (['cancel', 'resubmit'] as $action) {
            $this->postJson("$path/$action")->assertForbidden();
        }
        $this->login('staff');
        $this->postJson("$path/cancel")->assertOk();
        $this->postJson("$path/cancel")->assertUnprocessable();
        $this->login('admin');
        $this->postJson("$path/approve")->assertUnprocessable();
        $this->assertDatabaseMissing('products', ['sku' => 'TEST-M03']);
    }

    public function test_stale_and_rollback()
    {
        $id = $this->submit('update', ['name' => 'Cũ']);
        $this->p->update(['name' => 'Thay đổi sau khi gửi']);
        $this->login('admin');
        $this->postJson(self::ROOT."/$id/approve")->assertStatus(409);
        $this->assertEquals('Thay đổi sau khi gửi', $this->p->fresh()->name);
        $this->login('staff');
        $id = $this->submit();
        $this->login('admin');
        $dispatcher = ProductApprovalHistory::getEventDispatcher();
        ProductApprovalHistory::setEventDispatcher(clone $dispatcher);
        try {
            ProductApprovalHistory::creating(fn () => throw new \RuntimeException('Simulated history failure'));
            $this->postJson(self::ROOT."/$id/approve")->assertStatus(500);
        } finally {
            ProductApprovalHistory::setEventDispatcher($dispatcher);
        }
        $this->assertDatabaseHas('product_approval_requests', ['id' => $id, 'status' => 'pending']);
        $this->assertDatabaseMissing('products', ['sku' => 'TEST-M03']);
        $this->assertDatabaseMissing('product_variants', ['sku' => 'TEST-M03-A']);
    }

    public function test_revalidation_and_untouched_relations(): void
    {
        $first = $this->submit();
        $second = $this->submit();
        $this->login('admin');
        $this->postJson(self::ROOT."/$first/approve")->assertOk();
        $this->postJson(self::ROOT."/$second/approve")->assertUnprocessable();
        $this->assertDatabaseHas('product_approval_requests', ['id' => $second, 'status' => 'pending']);
        $this->login('staff');
        $product = $this->p;
        $old = $product->variants()->orderBy('id')->get()->toArray();
        $relations = ['order_items', 'stock_transactions', 'string_options', 'shoe_sizes', 'racket_specs', 'product_pairings', 'string_reminders'];
        $snap = fn () => collect($relations)->mapWithKeys(fn ($t) => [$t => DB::table($t)->orderBy('id')->get()->all()])->all();
        $before = $snap();
        $id = $this->submit('update', ['specs' => ['test' => 'M03'], 'variants' => [['sku' => 'TEST-M03-NEW', 'price' => 90000]]]);
        $this->login('admin');
        $this->postJson(self::ROOT."/$id/approve")->assertOk();
        $this->assertEquals(array_merge($product->specs, ['test' => 'M03']), $product->fresh()->specs);
        $this->assertEquals($old, $product->variants()->whereIn('id', array_column($old, 'id'))->orderBy('id')->get()->toArray());
        $this->assertEquals(0, $product->variants()->where('sku', 'TEST-M03-NEW')->firstOrFail()->inventory->quantity);
        $this->login('staff');
        $stop = $this->submit('delete', []);
        $this->login('admin');
        $this->postJson(self::ROOT."/$stop/approve")->assertOk();
        $this->assertEquals($before, $snap());
    }
}
