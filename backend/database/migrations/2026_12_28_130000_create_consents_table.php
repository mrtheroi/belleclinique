<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('consents', function (Blueprint $table): void {
            $table->id();
            // A signed document: it goes nowhere because a patient is deleted.
            $table->foreignId('client_id')->index()->constrained();
            $table->string('kind');
            $table->string('title');
            // The text exactly as it was read and signed; later changes to the wording or the patient do not touch it.
            $table->text('text');
            $table->text('signature');
            $table->foreignId('captured_by_id')->constrained('users');
            $table->timestamp('signed_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consents');
    }
};
