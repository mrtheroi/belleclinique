<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('treatment_records', function (Blueprint $table): void {
            $table->id();
            // One appointment is one session, captured once and corrected in place.
            $table->foreignId('appointment_id')->unique()->constrained();
            $table->string('lot')->nullable();
            $table->string('dose')->nullable();
            $table->text('note')->nullable();
            $table->foreignId('recorded_by_id')->constrained('users');
            // Goes up with every save, so nobody writes over what someone else saved meanwhile.
            $table->unsignedInteger('revision');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('treatment_records');
    }
};
