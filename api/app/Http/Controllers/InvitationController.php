<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\AcceptOrganizationInvitation;
use App\Http\Resources\InvitationPreviewResource;
use App\Http\Resources\OrganizationResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The invited person's side: open the link, then accept it while logged in. */
class InvitationController extends Controller
{
    public function show(string $token): InvitationPreviewResource
    {
        $invitation = AcceptOrganizationInvitation::find($token);

        abort_unless($invitation->organization->active, 404, 'Convite não encontrado.');
        abort_if($invitation->isExpired(), 410, 'Este convite expirou. Peça um novo convite ao administrador.');

        return new InvitationPreviewResource($invitation);
    }

    public function accept(Request $request, string $token, AcceptOrganizationInvitation $action): JsonResponse
    {
        $invitation = $action->execute($token, $request->user());

        return response()->json(['data' => [
            'organization' => new OrganizationResource($invitation->organization),
            'role' => $invitation->role,
        ]]);
    }
}
