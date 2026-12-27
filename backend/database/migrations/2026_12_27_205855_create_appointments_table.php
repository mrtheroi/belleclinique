<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained();
            $table->foreignId('service_id')->constrained();
            $table->foreignId('specialist_id')->constrained('users');
            // Calendar values on the clinic's clock, as the agenda shows them.
            $table->date('date');
            $table->time('starts_at');
            $table->time('ends_at');
            // What the service took and cost when it was booked.
            $table->unsignedSmallInteger('duration_minutes');
            $table->unsignedInteger('price_cents');
            $table->string('status');
            $table->foreignId('booked_by_id')->constrained('users');
            $table->timestamps();

            $table->index(['date', 'specialist_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('appointments');
    }
};
