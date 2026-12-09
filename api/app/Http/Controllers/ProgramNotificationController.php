<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\NotifyProgramPeople;
use App\Models\Program;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;

/** E-mail notices to the people responsible for a program (EXT-04). */
class ProgramNotificationController extends Controller
{
    public function __construct(private readonly NotifyProgramPeople $notify) {}

    /** Who is responsible and whether each one was notified. Any member, like the program detail. */
    public function index(Request $request): JsonResource
    {
        return new JsonResource($this->notify->summary($this->findProgram($request, 'view')));
    }

    /** Queues the notices not sent yet. Running it again never e-mails the same person twice. Admin and editor. */
    public function store(Request $request): JsonResource
    {
        $program = $this->findProgram($request, 'editPrograms');
        $queued = $this->notify->execute($program);

        return (new JsonResource($this->notify->summary($program->refresh())))->additional(['meta' => ['queued' => $queued]]);
    }

    private function findProgram(Request $request, string $ability): Program
    {
        $organization = $request->route('organization');
        Gate::authorize($ability, $organization);

        $program = $organization->programs()->where('is_template', false)->find($request->route('program'));
        abort_if($program === null, 404, 'Programa não encontrado nesta instituição.');

        return $program;
    }
}
