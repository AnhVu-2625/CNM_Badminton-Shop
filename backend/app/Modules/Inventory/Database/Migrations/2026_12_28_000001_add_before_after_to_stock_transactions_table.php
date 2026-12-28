<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stock_transactions', function (Blueprint $table) {
            if (! Schema::hasColumn('stock_transactions', 'quantity_before')) {
                $table->integer('quantity_before')->nullable()->after('quantity');
            }
            if (! Schema::hasColumn('stock_transactions', 'quantity_after')) {
                $table->integer('quantity_after')->nullable()->after('quantity_before');
            }
        });
    }

    public function down(): void
    {
        Schema::table('stock_transactions', function (Blueprint $table) {
            $drop = array_values(array_filter(
                ['quantity_before', 'quantity_after'],
                fn (string $col) => Schema::hasColumn('stock_transactions', $col)
            ));
            if ($drop !== []) {
                $table->dropColumn($drop);
            }
        });
    }
};
