<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sales', function (Blueprint $table): void {
            $table->id();
            // Made by the screen for each sale, so charging it again after losing the answer finds this one.
            $table->uuid('key')->unique();
            $table->foreignId('cash_register_id')->index()->constrained();
            $table->foreignId('client_id')->constrained();
            // The day on the clinic's calendar.
            $table->date('sold_on')->index();
            $table->string('payment_method');
            $table->unsignedBigInteger('subtotal_cents');
            $table->unsignedTinyInteger('discount_percent');
            $table->unsignedBigInteger('total_cents');
            $table->foreignId('charged_by_id')->constrained('users');
            $table->timestamps();
        });

        Schema::create('sale_lines', function (Blueprint $table): void {
            $table->id();
            // PostgreSQL does not index these by itself.
            $table->foreignId('sale_id')->index()->constrained();
            // One or the other. The name, area and price are the ones it was sold with.
            $table->foreignId('service_id')->nullable()->constrained();
            $table->foreignId('inventory_item_id')->nullable()->constrained();
            $table->string('name');
            $table->string('area')->nullable();
            $table->unsignedInteger('price_cents');
            $table->unsignedInteger('quantity');
        });

        Schema::table('inventory_movements', function (Blueprint $table): void {
            // Set when a sale moved it.
            $table->foreignId('sale_line_id')->nullable()->index()->constrained();
        });
    }

    public function down(): void
    {
        Schema::table('inventory_movements', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('sale_line_id');
        });
        Schema::dropIfExists('sale_lines');
        Schema::dropIfExists('sales');
    }
};
