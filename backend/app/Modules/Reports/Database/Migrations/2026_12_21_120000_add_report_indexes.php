<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->index('completed_at'));
        // PostgreSQL does not index foreign keys on its own; best sellers join on this one.
        Schema::table('order_items', fn (Blueprint $table) => $table->index('order_id'));
    }

    public function down(): void
    {
        Schema::table('order_items', fn (Blueprint $table) => $table->dropIndex(['order_id']));
        Schema::table('orders', fn (Blueprint $table) => $table->dropIndex(['completed_at']));
    }
};
