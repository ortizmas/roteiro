<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\RegisterUser;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request, RegisterUser $registerUser): JsonResponse
    {
        $user = $registerUser->handle(...$request->safe()->only(['name', 'email', 'password']));

        return new UserResource($user)->response()->setStatusCode(201);
    }

    public function login(LoginRequest $request): UserResource
    {
        abort_unless($request->hasSession(), 419, 'Sessão indisponível. Atualize a página e tente novamente.');

        $guard = Auth::guard('web');

        if (! $guard->attempt($request->validated())) {
            throw ValidationException::withMessages(['email' => 'E-mail ou senha inválidos.']);
        }

        return new UserResource($guard->user());
    }
}
