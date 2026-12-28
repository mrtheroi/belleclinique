<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_items', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('search_name')->unique();
            $table->string('type');
            $table->string('unit');
            $table->unsignedInteger('minimum');
            // Goes up with every movement, so none is registered over a stock that changed meanwhile.
            $table->unsignedInteger('revision')->default(0);
            $table->timestamps();
        });

        Schema::create('inventory_lots', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('inventory_item_id')->constrained();
            // Null for what comes without one, such as gloves.
            $table->string('lot')->nullable();
            $table->date('expires_on')->nullable();
            $table->unsignedInteger('quantity');
            $table->timestamps();
            $table->unique(['inventory_item_id', 'lot']);
        });

        Schema::create('inventory_movements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('inventory_lot_id')->constrained();
            $table->string('direction');
            $table->unsignedInteger('quantity');
            $table->string('reason');
            $table->foreignId('registered_by_id')->constrained('users');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('inventory_lots');
        Schema::dropIfExists('inventory_items');
    }
};
