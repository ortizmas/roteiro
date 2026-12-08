<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Program;
use App\Models\ProgramRecurrence;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

/**
 * Weekly repetition of a program ("todo sábado", "a cada 2 semanas").
 * The program that holds the rule is the source of the series: each occurrence is a copy of it,
 * on the same weekday, every `interval_weeks` weeks after its date, until `ends_on`.
 */
class ManageProgramRecurrence
{
    /** How far ahead a series can go, counted from the source program's date. */
    public const MAX_MONTHS = 12;

    public function __construct(private readonly DuplicateProgram $duplicate) {}

    /**
     * Creates or replaces the rule. Occurrences generated before are kept as they are.
     *
     * @param  array{interval_weeks: int, ends_on: string, copy_people?: bool}  $data
     */
    public function configure(Program $program, array $data): ProgramRecurrence
    {
        if ($program->recurrence_id !== null) {
            throw ValidationException::withMessages([
                'program' => 'Este programa já faz parte de uma série. Configure a repetição no programa de origem.',
            ]);
        }

        $date = $this->day($program->date);
        $endsOn = $this->day($data['ends_on']);
        $limit = $date->addMonthsNoOverflow(self::MAX_MONTHS);
        if ($endsOn->lessThanOrEqualTo($date)) {
            throw ValidationException::withMessages(['ends_on' => 'A data final deve ser depois da data do programa.']);
        }
        if ($endsOn->greaterThan($limit)) {
            throw ValidationException::withMessages([
                'ends_on' => 'A repetição pode ir no máximo até '.$limit->format('d/m/Y').' (12 meses depois da data do programa).',
            ]);
        }

        $rule = $program->recurrenceRule ?? new ProgramRecurrence;
        $rule->fill([
            'interval_weeks' => $data['interval_weeks'],
            'ends_on' => $endsOn->toDateString(),
            'copy_people' => $data['copy_people'] ?? false,
        ]);
        $rule->organization_id = $program->organization_id;
        $rule->program_id = $program->id;
        $rule->save();

        return $rule;
    }

    /**
     * All dates of the series, without the source program's own date.
     *
     * @return list<string> dates as Y-m-d
     */
    public function dates(ProgramRecurrence $rule, Program $source): array
    {
        $dates = [];
        $endsOn = $this->day($rule->ends_on)->toDateString();
        $next = $this->day($source->date)->addWeeks($rule->interval_weeks);

        // Y-m-d strings compare in calendar order, so a plain <= is enough here.
        while ($next->toDateString() <= $endsOn) {
            $dates[] = $next->toDateString();
            $next = $next->addWeeks($rule->interval_weeks);
        }

        return $dates;
    }

    /**
     * Dates of the series that still have no occurrence.
     *
     * @return list<string>
     */
    public function pendingDates(ProgramRecurrence $rule, Program $source): array
    {
        $existing = $this->existingDates($rule);

        return array_values(array_filter($this->dates($rule, $source), fn (string $date) => ! in_array($date, $existing, true)));
    }

    /**
     * Creates one draft program for each date of the series that has no occurrence yet.
     * Running it again only fills the missing dates: it never creates a second program for the same date.
     *
     * @return list<Program> the programs created now (empty when everything was already generated)
     */
    public function generate(ProgramRecurrence $rule, User $user): array
    {
        return $rule->getConnection()->transaction(function () use ($rule, $user): array {
            // The lock makes a second request, sent at the same moment, wait for this one to finish.
            // When it continues, it already sees the occurrences created here and skips them.
            // The unique (recurrence_id, date) index in the database is the last guard.
            $rule = ProgramRecurrence::query()->lockForUpdate()->findOrFail($rule->id);
            $source = $rule->program()->firstOrFail();
            $created = [];

            foreach ($this->pendingDates($rule, $source) as $date) {
                $occurrence = $this->duplicate->execute($source, $user, [
                    'title' => $source->title,
                    'date' => $date,
                    'copy_people' => $rule->copy_people,
                ]);
                $occurrence->recurrence_id = $rule->id;
                $occurrence->save();
                $created[] = $occurrence;
            }

            return $created;
        }, 3);
    }

    /** @return list<string> */
    private function existingDates(ProgramRecurrence $rule): array
    {
        return $rule->occurrences()->pluck('date')
            ->map(fn (mixed $date) => $this->day($date)->toDateString())->values()->all();
    }

    /** The database may answer a date as "2026-12-13" or "2026-12-13 00:00:00": keep only the day. */
    private function day(mixed $value): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', substr((string) $value, 0, 10));
    }
}
