<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\SaveSongRequest;
use App\Http\Resources\SongResource;
use App\Models\Song;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class SongController extends Controller
{
    /** Paginated list. `search` filters by title or artist (used by the editor's autocomplete). */
    public function index(Request $request): AnonymousResourceCollection
    {
        $organization = $request->route('organization');
        Gate::authorize('view', $organization);
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $songs = $organization->songs()->orderBy('title')->orderBy('id');
        $search = trim((string) ($validated['search'] ?? ''));
        if ($search !== '') {
            // Escape LIKE wildcards so "%" or "_" typed by the user are searched literally.
            $pattern = '%'.addcslashes($search, '\\%_').'%';
            $songs->where(fn ($query) => $query->where('title', 'like', $pattern)->orWhere('artist', 'like', $pattern));
        }

        return SongResource::collection($songs->paginate((int) ($validated['per_page'] ?? 15))->withQueryString());
    }

    public function store(SaveSongRequest $request): SongResource
    {
        $organization = $request->route('organization');

        return new SongResource($organization->songs()->create($request->validated())->refresh());
    }

    public function update(SaveSongRequest $request): SongResource
    {
        $song = $this->findSong($request);
        // PUT replaces the whole song: an optional field left out of the body is cleared.
        $song->update([...['artist' => null, 'key' => null, 'link' => null], ...$request->validated()]);

        return new SongResource($song);
    }

    public function destroy(Request $request): Response
    {
        Gate::authorize('manageSongs', $request->route('organization'));
        $this->findSong($request)->delete();

        return response()->noContent();
    }

    /** Looks the song up inside the organization of the URL: another organization's id becomes 404. */
    private function findSong(Request $request): Song
    {
        return $request->route('organization')->songs()->findOrFail($request->route('song'));
    }
}
