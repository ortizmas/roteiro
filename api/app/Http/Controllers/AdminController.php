<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Resources\OrganizationResource;
use App\Http\Resources\UserResource;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    public function organizations(): AnonymousResourceCollection
    {
        return OrganizationResource::collection(Organization::query()->orderBy('name')->orderBy('id')->paginate());
    }

    public function users(): AnonymousResourceCollection
    {
        return UserResource::collection(User::query()->orderBy('name')->orderBy('id')->paginate());
    }

    public function updateUser(Request $request, User $user): UserResource
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class)->ignore($user)],
        ], ['email.unique' => 'Este e-mail já está cadastrado.']);

        try {
            $user->update($data);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'Este e-mail já está cadastrado.']);
        }

        return new UserResource($user);
    }

    public function suspend(Request $request): OrganizationResource
    {
        $organization = $request->route('organization');
        $request->validate(['active' => ['required', 'boolean']]);
        $organization->update(['active' => $request->boolean('active')]);

        return new OrganizationResource($organization);
    }
}
