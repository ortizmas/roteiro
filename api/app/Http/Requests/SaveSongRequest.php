<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Models\Organization;
use Illuminate\Database\Query\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Body for creating or editing a song of the organization's library. */
class SaveSongRequest extends FormRequest
{
    public function authorize(): bool
    {
        $organization = $this->route('organization');

        return $organization instanceof Organization && Gate::allows('manageSongs', $organization);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var Organization $organization */
        $organization = $this->route('organization');
        $artist = $this->filled('artist') ? (string) $this->input('artist') : null;

        return [
            // Same title and same artist (or both without artist) only once per organization.
            'title' => ['required', 'string', 'max:255', Rule::unique('songs', 'title')
                ->where('organization_id', $organization->id)
                ->where(fn (Builder $query) => $artist === null ? $query->whereNull('artist') : $query->where('artist', $artist))
                ->ignore($this->route('song'))],
            'artist' => ['nullable', 'string', 'max:255'],
            'key' => ['nullable', 'string', 'max:10'],
            'link' => ['nullable', 'url:http,https', 'max:2048'],
            'organization_id' => ['missing'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['title.unique' => 'Esta música já está na biblioteca.'];
    }
}
