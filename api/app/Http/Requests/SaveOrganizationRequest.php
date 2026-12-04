<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Models\Organization;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class SaveOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $organization = $this->route('organization');

        return $organization instanceof Organization
            ? Gate::allows('update', $organization)
            : Gate::allows('create', Organization::class);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $organization = $this->route('organization');
        $uniqueSlug = Rule::unique(Organization::class, 'slug');

        if ($organization instanceof Organization) {
            $uniqueSlug->ignore($organization);
        }

        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:255', 'regex:/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/', $uniqueSlug],
            'type' => ['required', Rule::in(['church', 'company', 'wedding', 'other'])],
            'active' => ['missing'],
        ];
    }
}
