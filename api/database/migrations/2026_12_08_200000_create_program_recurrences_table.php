<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Repetition rule of a program (the "source" of the series): every N weeks, until a final date.
        Schema::create('program_recurrences', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            // One rule per source program. Deleting the source removes the rule (the occurrences stay).
            $table->foreignId('program_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('interval_weeks');
            $table->date('ends_on');
            $table->boolean('copy_people')->default(false);
            $table->timestamps();
        });

        // Each generated occurrence points to the rule that created it.
        // The unique pair is the guarantee that running the generation again never duplicates a date,
        // even when two requests arrive at the same time.
        Schema::table('programs', function (Blueprint $table): void {
            $table->foreignId('recurrence_id')->nullable()->after('is_template')
                ->constrained('program_recurrences')->nullOnDelete();
            $table->unique(['recurrence_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::table('programs', function (Blueprint $table): void {
            // MySQL uses the unique index for the foreign key, so the key goes first.
            $table->dropForeign(['recurrence_id']);
            $table->dropUnique(['recurrence_id', 'date']);
            $table->dropColumn('recurrence_id');
        });
        Schema::dropIfExists('program_recurrences');
    }
};
