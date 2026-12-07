<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class SaveOrganizationMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('manageMembers', $this->route('organization'));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'user_id' => $this->isMethod('POST') ? ['required', 'integer', 'exists:users,id'] : ['missing'],
            'role' => ['required', 'string', Rule::in(['admin', 'editor', 'viewer'])],
        ];
    }
}
