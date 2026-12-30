<?php

namespace App\Modules\BadmintonUtilities\Tests\Feature;

use App\Modules\BadmintonUtilities\Database\Seeders\UtilitiesDemoSeeder;
use App\Modules\Catalog\Database\Seeders\ExpandedCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class UtilitiesDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_import_supports_advice_comparison_size_and_preserves_existing_rows(): void
    {
        $this->seed(ExpandedCatalogSeeder::class);
        $this->seed(UtilitiesDemoSeeder::class);
        $counts = [DB::table('racket_specs')->count(), DB::table('shoe_sizes')->count()];
        $this->assertSame(63, $counts[0]);
        DB::table('racket_specs')->where('id', DB::table('racket_specs')->min('id'))->update(['weight' => 79]);
        DB::table('shoe_sizes')->where('id', DB::table('shoe_sizes')->min('id'))->update(['eu' => 34.5]);
        $before = DB::table('racket_specs')->orderBy('id')->get()->toJson();
        $sizes = DB::table('shoe_sizes')->orderBy('id')->get()->toJson();
        $this->seed(UtilitiesDemoSeeder::class);
        $this->assertSame($before, DB::table('racket_specs')->orderBy('id')->get()->toJson());
        $this->assertSame($sizes, DB::table('shoe_sizes')->orderBy('id')->get()->toJson());
        $options = $this->getJson('/api/v1/utilities/options')->assertOk()->json();
        $this->assertCount(63, $options['rackets']);
        $this->assertNotEmpty($options['brands']);
        $this->postJson('/api/v1/utilities/quiz', ['level' => 'beginner', 'style' => 'mixed', 'strength' => 'light', 'budget' => 5000000])
            ->assertOk()->assertJsonCount(3, 'data');
        $ids = array_column(array_slice($options['comparison']['rackets'], 0, 2), 'id');
        $this->getJson('/api/v1/utilities/compare?'.http_build_query(['ids' => $ids]))->assertOk()->assertJsonCount(4, 'data.0.radar');
        $this->getJson('/api/v1/utilities/size?brand_id='.$options['brands'][0]['id'].'&cm=25.5')
            ->assertOk()->assertJsonPath('data.eu', '38.5');
    }
}
