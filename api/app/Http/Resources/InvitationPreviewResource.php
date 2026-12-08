<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\OrganizationInvitation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What the invited person sees before accepting: only the institution name, the role and the address.
 *
 * @mixin OrganizationInvitation
 */
class InvitationPreviewResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'email' => $this->email,
            'role' => $this->role,
            'expires_at' => $this->expires_at->toIso8601String(),
            'organization' => ['name' => $this->organization->name],
        ];
    }
}
