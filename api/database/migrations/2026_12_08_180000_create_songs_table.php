<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('songs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('artist')->nullable();
            // Musical key ("tom"), e.g. "G", "F#m". Free text, short.
            $table->string('key', 10)->nullable();
            $table->string('link', 2048)->nullable();
            $table->timestamps();
            // Autocomplete searches by title inside one organization.
            $table->index(['organization_id', 'title']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('songs');
    }
};
