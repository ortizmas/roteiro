<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Models\Organization;
use App\Models\ProgramRecurrence;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/** Body for configuring the weekly repetition of a program. Dates relative to the program are checked in the Action. */
class SaveProgramRecurrenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $organization = $this->route('organization');

        return $organization instanceof Organization && Gate::allows('editPrograms', $organization);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'interval_weeks' => ['required', 'integer', 'min:1', 'max:'.ProgramRecurrence::MAX_INTERVAL_WEEKS],
            'ends_on' => ['required', 'date_format:Y-m-d'],
            'copy_people' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['interval_weeks' => 'intervalo', 'ends_on' => 'data final', 'copy_people' => 'copiar responsáveis'];
    }
}
