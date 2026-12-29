<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** For databases seeded earlier; new ones get the same condition from this module's seeder. */
return new class extends Migration
{
    public function up(): void
    {
        foreach (DB::table('promotions')->where('name', 'Chào khách mới')->pluck('id') as $id) {
            $condition = ['promotion_id' => $id, 'condition_type' => 'new_customer'];
            if (DB::table('promotion_conditions')->where($condition)->doesntExist()) {
                DB::table('promotion_conditions')->insert([...$condition, 'created_at' => now(), 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        DB::table('promotion_conditions')->where('condition_type', 'new_customer')
            ->whereIn('promotion_id', DB::table('promotions')->where('name', 'Chào khách mới')->select('id'))->delete();
    }
};
