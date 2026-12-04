<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

class RegisterUser
{
    public function handle(string $name, string $email, string $password): User
    {
        try {
            return User::create([
                'name' => $name,
                'email' => $email,
                'password' => $password,
            ]);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'Este e-mail já está cadastrado.']);
        }
    }
}
