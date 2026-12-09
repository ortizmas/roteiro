<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Resources\PersonResource;
use App\Models\Person;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class PersonController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $organization = $request->route('organization');
        Gate::authorize('view', $organization);

        return PersonResource::collection($organization->people()->orderBy('name')->orderBy('id')->paginate());
    }

    public function store(Request $request): PersonResource
    {
        $organization = $request->route('organization');
        Gate::authorize('managePeople', $organization);

        return new PersonResource($organization->people()->create($this->validatePerson($request))->refresh());
    }

    public function update(Request $request): PersonResource
    {
        $person = $this->findEditablePerson($request);
        $person->update($this->validatePerson($request));

        return new PersonResource($person);
    }

    public function destroy(Request $request): Response
    {
        $this->findEditablePerson($request)->delete();

        return response()->noContent();
    }

    private function findEditablePerson(Request $request): Person
    {
        $organization = $request->route('organization');
        Gate::authorize('managePeople', $organization);

        return $organization->people()->findOrFail($request->route('person'));
    }

    /** @return array<string, mixed> */
    private function validatePerson(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'string', 'email', 'max:255'],
            'organization_id' => ['missing'],
        ]);
    }
}
