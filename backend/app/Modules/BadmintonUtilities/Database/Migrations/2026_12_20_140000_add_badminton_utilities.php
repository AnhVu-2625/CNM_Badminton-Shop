<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('racket_specs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->unique()->constrained()->cascadeOnDelete();
            $t->decimal('weight', 5, 1);
            $t->unsignedSmallInteger('balance');
            $t->unsignedTinyInteger('stiffness');
            $t->decimal('max_kg', 4, 1);
        });
        Schema::create('shoe_sizes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('brand_id')->constrained()->cascadeOnDelete();
            $t->decimal('cm', 4, 1);
            $t->decimal('eu', 4, 1);
            $t->unique(['brand_id', 'cm']);
        });
        Schema::create('string_options', function (Blueprint $t) {
            $t->id();
            $t->foreignId('variant_id')->unique()->constrained('product_variants')->restrictOnDelete();
            $t->unsignedInteger('fee');
        });
        Schema::create('product_pairings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->foreignId('accessory_id')->constrained('products')->cascadeOnDelete();
            $t->unique(['product_id', 'accessory_id']);
        });
        Schema::table('cart_items', function (Blueprint $t) {
            $t->json('stringing')->nullable();
            $t->string('service_key', 60)->default('');
            $t->unique(['cart_id', 'variant_id', 'service_key'], 'cart_service_unique');
            $t->dropUnique(['cart_id', 'variant_id']);
        });
        Schema::table('order_items', fn (Blueprint $t) => $t->json('stringing')->nullable());
        Schema::create('string_reminders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->unique()->constrained()->cascadeOnDelete();
            $t->unsignedSmallInteger('sessions')->default(0);
            $t->boolean('enabled')->default(false);
            $t->timestamp('completed_at')->nullable();
            $t->timestamp('due_at')->nullable()->index();
            $t->timestamp('sent_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('cart_items', function (Blueprint $t) {
            $t->unique(['cart_id', 'variant_id']);
            $t->dropUnique('cart_service_unique');
            $t->dropColumn(['service_key', 'stringing']);
        });
        Schema::table('order_items', fn (Blueprint $t) => $t->dropColumn('stringing'));
        foreach (['string_reminders', 'product_pairings', 'string_options', 'shoe_sizes', 'racket_specs'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
