<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table): void {
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('cancelled_by_id')->nullable()->constrained('users');
            $table->string('cancellation_reason', 500)->nullable();
        });

        Schema::table('cash_registers', function (Blueprint $table): void {
            $table->timestamp('closed_at')->nullable();
            $table->foreignId('closed_by_id')->nullable()->constrained('users');
            // What there should have been in cash and what was counted.
            $table->unsignedBigInteger('expected_cents')->nullable();
            $table->unsignedBigInteger('counted_cents')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('cash_registers', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('closed_by_id');
            $table->dropColumn(['closed_at', 'expected_cents', 'counted_cents']);
        });
        Schema::table('sales', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('cancelled_by_id');
            $table->dropColumn(['cancelled_at', 'cancellation_reason']);
        });
    }
};
