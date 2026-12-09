<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Actions\NotifyProgramPeople;
use App\Mail\ProgramAssignmentMail;
use App\Models\ProgramNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/**
 * Sends one assignment notice. Safe to run more than once for the same row:
 * the row is locked and "sent_at" is checked first, so a duplicated job or a retry never sends a second e-mail.
 */
class SendProgramNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> Seconds to wait before each new attempt. */
    public array $backoff = [60, 300];

    public function __construct(public int $notificationId) {}

    public function handle(NotifyProgramPeople $notify): void
    {
        DB::transaction(function () use ($notify): void {
            $notification = ProgramNotification::query()->lockForUpdate()->find($this->notificationId);
            if ($notification === null || $notification->sent_at !== null) {
                return; // program/person deleted, or already sent by another run
            }

            $program = $notification->program;
            $person = $notification->person;
            // Unpublished in the meantime: keep it pending; asking again after publishing sends it.
            if ($program->status !== 'published') {
                return;
            }

            $assignments = $notify->assignments($program, $person);
            if ($assignments === []) {
                // No longer responsible for anything: forget the row, so a future assignment can be notified.
                $notification->delete();

                return;
            }

            Mail::to($notification->email)->send(new ProgramAssignmentMail($program, $person, $assignments));
            $notification->update(['sent_at' => now()]);
        });
    }
}
