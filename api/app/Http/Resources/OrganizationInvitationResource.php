<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\OrganizationInvitation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Invitation as seen by the institution's admins. The token is never returned: it only goes by e-mail.
 *
 * @mixin OrganizationInvitation
 */
class OrganizationInvitationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'email' => $this->email,
            'role' => $this->role,
            'expires_at' => $this->expires_at->toIso8601String(),
            'expired' => $this->isExpired(),
            'invited_by' => $this->inviter?->name,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
