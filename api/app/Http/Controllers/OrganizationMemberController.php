<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\ChangeOrganizationMember;
use App\Http\Requests\SaveOrganizationMemberRequest;
use App\Http\Resources\OrganizationMemberResource;
use App\Models\User;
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

    public function candidates(Request $request): JsonResponse
    {
        $organization = $request->route('organization');
        Gate::authorize('manageMembers', $organization);

        $search = $request->validate(['search' => ['nullable', 'string', 'max:255']])['search'] ?? '';
        $users = User::query()
            ->whereDoesntHave('organizations', fn ($query) => $query->whereKey($organization->id))
            ->when($search !== '', fn ($query) => $query->whereLike('name', '%'.$search.'%'))
            ->orderBy('name')->orderBy('id')->limit(25)->get(['id', 'name']);

        return response()->json(['data' => $users]);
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
