<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('program_sections', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('program_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->unsignedInteger('position');
            $table->timestamps();
            $table->index(['program_id', 'position']);
        });

        Schema::create('program_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('program_section_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('program_items')->cascadeOnDelete();
            $table->string('title');
            $table->time('start_time')->nullable();
            $table->unsignedInteger('duration_minutes')->nullable();
            $table->text('notes')->nullable();
            $table->enum('status', ['confirmed', 'pending'])->default('pending');
            $table->unsignedInteger('position');
            $table->timestamps();
            $table->index(['program_section_id', 'position']);
            $table->index('parent_id');
        });

        Schema::create('person_program_item', function (Blueprint $table): void {
            $table->foreignId('program_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('person_id')->constrained('people')->cascadeOnDelete();
            $table->primary(['program_item_id', 'person_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('person_program_item');
        Schema::dropIfExists('program_items');
        Schema::dropIfExists('program_sections');
    }
};
