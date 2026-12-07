<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Resources\OrganizationResource;
use App\Http\Resources\UserResource;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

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

    public function suspend(Request $request): OrganizationResource
    {
        $organization = $request->route('organization');
        $request->validate(['active' => ['required', 'boolean']]);
        $organization->update(['active' => $request->boolean('active')]);

        return new OrganizationResource($organization);
    }
}
