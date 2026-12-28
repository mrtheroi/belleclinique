<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('session_photos', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('appointment_id')->constrained();
            $table->string('moment');
            $table->string('angle');
            // Where the file is in the private storage.
            $table->string('path')->unique();
            $table->foreignId('uploaded_by_id')->constrained('users');
            $table->timestamps();
            $table->unique(['appointment_id', 'moment', 'angle']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('session_photos');
    }
};
