<?php

declare(strict_types=1);

namespace App\Actions;

use App\Jobs\SendProgramNotification;
use App\Models\Person;
use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\ProgramNotification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Assignment notices to the people responsible for a program's items (EXT-04).
 *
 * Specification:
 * - Channel: e-mail, to the address registered for the person ("people.email"). People without e-mail are listed
 *   as "no_email" and are not contacted.
 * - Moment: on demand, when an admin or editor asks for it, and only for a published program that has not happened
 *   yet (date today or later in America/Sao_Paulo). Nothing is sent on save or on a schedule.
 * - Delivery: each person gets one queued job; the row in "program_notifications" (unique program + person) records it.
 * - Reprocessing: asking again only queues people whose notice was never sent (new responsibles, people who received
 *   an e-mail address since, failed or still queued jobs). Who already received it is never e-mailed again.
 */
class NotifyProgramPeople
{
    public const TIMEZONE = 'America/Sao_Paulo';

    /**
     * Situation of each responsible person, ordered by name.
     *
     * @return list<array{person: array{id: int, name: string, email: string|null}, status: string, sent_at: string|null, assignments: list<string>}>
     */
    public function summary(Program $program): array
    {
        $notifications = $program->notifications()->get()->keyBy('person_id');

        return $this->responsible($program)->map(function (Person $person) use ($program, $notifications): array {
            /** @var ProgramNotification|null $notification */
            $notification = $notifications->get($person->id);

            return [
                'person' => ['id' => (int) $person->id, 'name' => (string) $person->name, 'email' => $person->email],
                'status' => match (true) {
                    $notification?->sent_at !== null => 'sent',
                    $notification !== null => 'pending',
                    $person->email === null => 'no_email',
                    default => 'not_sent',
                },
                'sent_at' => $notification?->sent_at?->toIso8601String(),
                'assignments' => array_map(fn (array $line): string => $line['label'], $this->assignments($program, $person)),
            ];
        })->values()->all();
    }

    /** Queues the notices that were never sent and answers how many were queued now. */
    public function execute(Program $program): int
    {
        return $program->getConnection()->transaction(function () use ($program): int {
            // Locking the program makes two simultaneous requests run one after the other.
            $program = Program::query()->lockForUpdate()->findOrFail($program->id);

            if ($program->status !== 'published') {
                throw ValidationException::withMessages(['status' => 'Publique o programa antes de notificar os responsáveis.']);
            }
            $today = Carbon::now(self::TIMEZONE)->toDateString();
            if (substr((string) $program->date, 0, 10) < $today) {
                throw ValidationException::withMessages(['date' => 'Este programa já aconteceu; não é possível notificar os responsáveis.']);
            }

            $people = $this->responsible($program)->filter(fn (Person $person): bool => $person->email !== null);
            if ($people->isEmpty()) {
                throw ValidationException::withMessages(['people' => 'Nenhum responsável deste programa tem e-mail cadastrado.']);
            }

            $queued = 0;
            foreach ($people as $person) {
                /** @var ProgramNotification $notification */
                $notification = $program->notifications()->firstOrCreate(
                    ['person_id' => $person->id],
                    ['organization_id' => $program->organization_id, 'email' => $person->email],
                );
                if ($notification->sent_at !== null) {
                    continue; // already received it: never twice
                }
                // A notice that failed (or is still waiting) goes to the person's current address.
                $notification->update(['email' => $person->email]);
                // afterCommit: the job only enters the queue when the row above is saved for good.
                SendProgramNotification::dispatch($notification->id)->afterCommit();
                $queued++;
            }

            return $queued;
        }, 3);
    }

    /**
     * Items (and subitems) of the program the person is responsible for, in the persisted order.
     *
     * @return list<array{label: string, start_time: string|null}>
     */
    public function assignments(Program $program, Person $person): array
    {
        $program->loadMissing(['sections.items' => fn ($items) => $items->whereNull('parent_id')
            ->orderBy('position')->orderBy('id')->with(['people', 'children.people'])]);

        $lines = [];
        foreach ($program->sections as $section) {
            foreach ($section->items as $item) {
                if ($this->assigned($item, $person)) {
                    $lines[] = $this->line($section->title.' › '.$item->title, $item);
                }
                foreach ($item->children as $child) {
                    if ($this->assigned($child, $person)) {
                        $lines[] = $this->line($section->title.' › '.$item->title.' › '.$child->title, $child);
                    }
                }
            }
        }

        return $lines;
    }

    /**
     * People of the program's institution assigned to at least one of its items or subitems.
     *
     * @return Collection<int, Person>
     */
    private function responsible(Program $program): Collection
    {
        return Person::query()
            ->where('organization_id', $program->organization_id)
            ->whereIn('id', fn ($query) => $query->select('person_program_item.person_id')
                ->from('person_program_item')
                ->join('program_items', 'program_items.id', '=', 'person_program_item.program_item_id')
                ->join('program_sections', 'program_sections.id', '=', 'program_items.program_section_id')
                ->where('program_sections.program_id', $program->id))
            ->orderBy('name')->orderBy('id')
            ->get();
    }

    private function assigned(ProgramItem $item, Person $person): bool
    {
        return $item->people->contains('id', $person->id);
    }

    /** @return array{label: string, start_time: string|null} */
    private function line(string $path, ProgramItem $item): array
    {
        $time = $item->start_time === null ? null : substr((string) $item->start_time, 0, 5);

        return ['label' => ($time === null ? '' : $time.' · ').$path, 'start_time' => $time];
    }
}
