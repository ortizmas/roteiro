<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Organization;
use Illuminate\Database\Seeder;

class OrganizationSeeder extends Seeder
{
    public function run(): void
    {
        Organization::firstOrCreate(
            ['slug' => 'igreja-exemplo'],
            ['name' => 'Igreja Exemplo', 'type' => 'church'],
        );

        Organization::firstOrCreate(
            ['slug' => 'casamento-exemplo'],
            ['name' => 'Casamento Exemplo', 'type' => 'wedding'],
        );
    }
}
