<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Resources\OrganizationResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class OrganizationController extends Controller
{
    public function show(Request $request): OrganizationResource
    {
        $organization = $request->route('organization');
        Gate::authorize('view', $organization);

        return new OrganizationResource($organization);
    }
}
