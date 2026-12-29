<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('promotions', function (Blueprint $table) {
            if (! Schema::hasColumn('promotions', 'max_discount_amount')) {
                $table->decimal('max_discount_amount', 12, 2)->nullable()->after('min_order_amount');
            }
            if (! Schema::hasColumn('promotions', 'per_user_limit')) {
                $table->unsignedInteger('per_user_limit')->nullable()->after('usage_limit');
            }
        });

        if (! Schema::hasTable('coupon_usages')) {
            Schema::create('coupon_usages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('coupon_id')->constrained('coupons')->cascadeOnDelete();
                $table->foreignId('promotion_id')->constrained('promotions')->cascadeOnDelete();
                $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->decimal('discount_amount', 12, 2)->default(0);
                $table->string('status', 20)->default('reserved'); // reserved, applied, released
                $table->timestamps();

                $table->unique(['coupon_id', 'order_id']);
                $table->index(['coupon_id', 'user_id', 'status']);
                $table->index(['promotion_id', 'user_id', 'status']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('coupon_usages');

        Schema::table('promotions', function (Blueprint $table) {
            $drop = array_values(array_filter(
                ['max_discount_amount', 'per_user_limit'],
                fn (string $col) => Schema::hasColumn('promotions', $col)
            ));
            if ($drop !== []) {
                $table->dropColumn($drop);
            }
        });
    }
};
