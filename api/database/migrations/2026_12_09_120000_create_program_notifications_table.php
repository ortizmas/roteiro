<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // E-mail is the channel of the assignment notices (EXT-04). Optional: people without it are not notified.
        Schema::table('people', function (Blueprint $table): void {
            $table->string('email')->nullable()->after('phone');
        });

        // One row per person per program: the record that the notice was (or still has to be) sent.
        // The unique pair is what keeps a second request, or a retried job, from e-mailing the same person twice.
        Schema::create('program_notifications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('program_id')->constrained()->cascadeOnDelete();
            $table->foreignId('person_id')->constrained('people')->cascadeOnDelete();
            // Address used for this notice; kept so the history does not change when the person is edited.
            $table->string('email');
            // Null while the e-mail is waiting in the queue (or failed and can be reprocessed).
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
            $table->unique(['program_id', 'person_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('program_notifications');
        Schema::table('people', function (Blueprint $table): void {
            $table->dropColumn('email');
        });
    }
};
