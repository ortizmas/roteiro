<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\SendOrganizationInvitation;
use App\Http\Requests\StoreOrganizationInvitationRequest;
use App\Http\Resources\OrganizationInvitationResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/** Invitations of one institution, managed by its admins (same permission as members). */
class OrganizationInvitationController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $organization = $request->route('organization');
        Gate::authorize('manageMembers', $organization);

        return OrganizationInvitationResource::collection(
            $organization->invitations()->pending()->with('inviter')->latest()->latest('id')->get(),
        );
    }

    public function store(StoreOrganizationInvitationRequest $request, SendOrganizationInvitation $action): JsonResponse
    {
        $invitation = $action->execute(
            $request->route('organization'),
            $request->user(),
            $request->validated('email'),
            $request->validated('role'),
        );

        return (new OrganizationInvitationResource($invitation->load('inviter')))->response()->setStatusCode(201);
    }

    public function destroy(Request $request): Response
    {
        $organization = $request->route('organization');
        Gate::authorize('manageMembers', $organization);

        // Scoped lookup: an id from another institution answers 404.
        $organization->invitations()->pending()->findOrFail((int) $request->route('invitation'))->delete();

        return response()->noContent();
    }
}
