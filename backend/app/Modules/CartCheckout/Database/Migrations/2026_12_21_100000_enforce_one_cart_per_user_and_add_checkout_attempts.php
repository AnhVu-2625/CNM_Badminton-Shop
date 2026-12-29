<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->mergeDuplicateCarts();

        Schema::table('carts', fn (Blueprint $table) => $table->unique('user_id'));

        // Remembers which order each "Đặt hàng" click produced, so a retry never creates a second one.
        Schema::create('checkout_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('idempotency_key', 64);
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'idempotency_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('checkout_attempts');
        Schema::table('carts', fn (Blueprint $table) => $table->dropUnique(['user_id']));
    }

    /** Older code could create several carts for one user; keep the oldest and move the lines over. */
    private function mergeDuplicateCarts(): void
    {
        $userIds = DB::table('carts')->whereNotNull('user_id')->groupBy('user_id')->havingRaw('count(*) > 1')->pluck('user_id');

        foreach ($userIds as $userId) {
            $cartIds = DB::table('carts')->where('user_id', $userId)->orderBy('id')->pluck('id');
            $keep = $cartIds->shift();
            foreach (DB::table('cart_items')->whereIn('cart_id', $cartIds)->orderBy('id')->get() as $item) {
                $same = DB::table('cart_items')->where('cart_id', $keep)->where('variant_id', $item->variant_id);
                if ($same->exists()) {
                    $same->increment('quantity', $item->quantity);
                } else {
                    DB::table('cart_items')->where('id', $item->id)->update(['cart_id' => $keep]);
                }
            }
            DB::table('cart_items')->whereIn('cart_id', $cartIds)->delete();
            DB::table('carts')->whereIn('id', $cartIds)->delete();
        }
    }
};
