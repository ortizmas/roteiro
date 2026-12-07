<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\ChangeOrganizationMember;
use App\Http\Requests\SaveOrganizationMemberRequest;
use App\Http\Resources\OrganizationMemberResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class OrganizationMemberController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $organization = $request->route('organization');
        Gate::authorize('manageMembers', $organization);

        return OrganizationMemberResource::collection(
            $organization->users()->orderBy('name')->orderBy('users.id')->paginate(),
        );
    }

    public function store(SaveOrganizationMemberRequest $request, ChangeOrganizationMember $action): JsonResponse
    {
        $member = $action->execute(
            $request->route('organization'),
            $request->integer('user_id'),
            $request->validated('role'),
            adding: true,
        );

        return (new OrganizationMemberResource($member))->response()->setStatusCode(201);
    }

    public function update(SaveOrganizationMemberRequest $request, ChangeOrganizationMember $action): OrganizationMemberResource
    {
        $member = $action->execute($request->route('organization'), (int) $request->route('user'), $request->validated('role'));

        return new OrganizationMemberResource($member);
    }

    public function destroy(Request $request, ChangeOrganizationMember $action): Response
    {
        $action->execute($request->route('organization'), (int) $request->route('user'), null);

        return response()->noContent();
    }
}
