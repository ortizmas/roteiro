<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Organization;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizationAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $organization = $request->route('organization');
        if (! $organization instanceof Organization) {
            $organization = Organization::query()->where('slug', $organization)->first();

            if ($organization === null) {
                return response()->json(['message' => 'Instituição não encontrada.'], 404);
            }

            $request->route()->setParameter('organization', $organization);
        }

        if (! $user->is_super_admin) {
            abort_unless($organization->active && $user->organizations()->whereKey($organization->getKey())->exists(), 403);
        }

        return $next($request);
    }
}
