<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\SaveOrganizationRequest;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class OrganizationController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return OrganizationResource::collection(
            $request->user()->organizations()->orderBy('name')->orderBy('organizations.id')->paginate(),
        );
    }

    public function store(SaveOrganizationRequest $request): OrganizationResource
    {
        $organization = new Organization(['active' => true]);
        $this->save($request, $organization);

        return new OrganizationResource($organization);
    }

    public function update(SaveOrganizationRequest $request): OrganizationResource
    {
        $organization = $request->route('organization');
        $this->save($request, $organization);

        return new OrganizationResource($organization);
    }

    private function save(SaveOrganizationRequest $request, Organization $organization): void
    {
        try {
            $organization->fill($request->validated())->save();
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['slug' => 'Este slug já está em uso.']);
        }
    }

    public function show(Request $request): OrganizationResource
    {
        $organization = $request->route('organization');
        Gate::authorize('view', $organization);

        return new OrganizationResource($organization);
    }
}
