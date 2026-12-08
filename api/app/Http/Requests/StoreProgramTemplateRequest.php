<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Models\Organization;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Body for saving an existing program of the organization as a template. */
class StoreProgramTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        $organization = $this->route('organization');

        return $organization instanceof Organization && Gate::allows('manageTemplates', $organization);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var Organization $organization */
        $organization = $this->route('organization');

        return [
            // The source must be a regular program of this same organization (never another organization's id).
            'program_id' => ['required', 'integer', Rule::exists('programs', 'id')
                ->where('organization_id', $organization->id)->where('is_template', false)],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
        ];
    }
}
