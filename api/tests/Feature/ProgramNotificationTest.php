<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\NotifyProgramPeople;
use App\Jobs\SendProgramNotification;
use App\Mail\ProgramAssignmentMail;
use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\ProgramNotification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use RuntimeException;
use Tests\TestCase;

class ProgramNotificationTest extends TestCase
{
    use RefreshDatabase;

    private Organization $organization;

    private Program $program;

    private Person $ana;

    private Person $bruno;

    private Person $carla;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 11, 20)->setTime(10, 0));

        $this->organization = Organization::factory()->create(['name' => 'Igreja Ação']);
        $this->ana = Person::factory()->create(['organization_id' => $this->organization->id, 'name' => 'Ana', 'email' => 'ana@example.com']);
        $this->bruno = Person::factory()->create(['organization_id' => $this->organization->id, 'name' => 'Bruno', 'email' => 'bruno@example.com']);
        // Responsible, but without e-mail: listed, never contacted.
        $this->carla = Person::factory()->create(['organization_id' => $this->organization->id, 'name' => 'Carla']);
        // Has e-mail but is not responsible for anything in the program.
        Person::factory()->create(['organization_id' => $this->organization->id, 'name' => 'Diego', 'email' => 'diego@example.com']);

        $this->program = Program::factory()->create([
            'organization_id' => $this->organization->id, 'title' => 'Culto de Sábado', 'date' => '2026-11-21',
            'start_time' => '09:00', 'location' => 'Templo', 'status' => 'published',
        ]);
        $section = $this->program->sections()->create(['title' => 'Escola Sabatina', 'position' => 1]);
        $abertura = $section->items()->create(['title' => 'Abertura', 'position' => 1, 'start_time' => '09:05']);
        $abertura->people()->attach([$this->ana->id, $this->carla->id]);
        // Ana appears twice (item and subitem): she still gets a single e-mail, listing both.
        $section->items()->create(['title' => 'Oração', 'position' => 1, 'parent_id' => $abertura->id])
            ->people()->attach([$this->ana->id, $this->bruno->id]);
    }

    private function member(string $role, ?Organization $organization = null): User
    {
        return User::factory()->hasAttached($organization ?? $this->organization, ['role' => $role], 'organizations')->create();
    }

    private function url(?Program $program = null, ?Organization $organization = null): string
    {
        $organization ??= $this->organization;

        return "/api/v1/organizations/{$organization->slug}/programs/".($program ?? $this->program)->id.'/notifications';
    }

    public function test_editor_notifies_each_responsible_with_email_once(): void
    {
        $this->actingAs($this->member('editor'), 'web');

        $response = $this->postJson($this->url())->assertOk()->assertJsonPath('meta.queued', 2);

        $this->assertSame(['Ana', 'Bruno', 'Carla'], array_column(array_column($response->json('data'), 'person'), 'name'));
        $response->assertJsonPath('data.0.status', 'sent')
            ->assertJsonPath('data.1.status', 'sent')
            ->assertJsonPath('data.2.status', 'no_email')
            ->assertJsonPath('data.2.sent_at', null)
            ->assertJsonPath('data.0.assignments', ['09:05 · Escola Sabatina › Abertura', 'Escola Sabatina › Abertura › Oração']);

        Mail::assertSentCount(2);
        Mail::assertSent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('ana@example.com')
            && $mail->person->is($this->ana) && count($mail->assignments) === 2);
        Mail::assertSent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('bruno@example.com'));
        Mail::assertNotSent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('diego@example.com'));

        // Content of the e-mail: program, date, place and the person's items.
        $mail = Mail::sent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('ana@example.com'))->first();
        $mail->assertHasSubject('Você está escalado: Culto de Sábado (21/11/2026)');
        $mail->assertSeeInText('Olá, Ana');
        $mail->assertSeeInText('21/11/2026 às 09:00');
        $mail->assertSeeInText('Templo');
        $mail->assertSeeInText('09:05 · Escola Sabatina › Abertura');
        $mail->assertSeeInText('Escola Sabatina › Abertura › Oração');
        $mail->assertDontSeeInText('Ver programa'); // no public link yet
    }

    public function test_reprocessing_only_sends_to_new_recipients_and_never_duplicates(): void
    {
        $this->actingAs($this->member('admin'), 'web');
        $this->postJson($this->url())->assertOk()->assertJsonPath('meta.queued', 2);

        // Running again with nothing new: no e-mail.
        $this->postJson($this->url())->assertOk()->assertJsonPath('meta.queued', 0);
        Mail::assertSentCount(2);

        // Carla gets an e-mail address and Diego becomes responsible: only these two are notified now.
        $this->carla->update(['email' => 'carla@example.com']);
        $diego = Person::query()->where('name', 'Diego')->firstOrFail();
        $this->program->sections()->firstOrFail()->items()->whereNull('parent_id')->firstOrFail()->people()->attach($diego);

        $this->postJson($this->url())->assertOk()->assertJsonPath('meta.queued', 2);
        Mail::assertSentCount(4);
        Mail::assertSent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('carla@example.com'));
        Mail::assertSent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('diego@example.com'));
        Mail::assertSent(ProgramAssignmentMail::class, fn (ProgramAssignmentMail $mail) => $mail->hasTo('ana@example.com'), 1);
        $this->assertSame(4, ProgramNotification::query()->count());
    }

    public function test_failed_delivery_stays_pending_and_is_resent_on_reprocessing(): void
    {
        $this->actingAs($this->member('editor'), 'web');
        Queue::fake();

        $this->postJson($this->url())->assertOk()->assertJsonPath('meta.queued', 2)
            ->assertJsonPath('data.0.status', 'pending');
        Queue::assertPushed(SendProgramNotification::class, 2);
        $notification = ProgramNotification::query()->where('person_id', $this->ana->id)->firstOrFail();

        // The mail server fails: the row keeps sent_at null.
        $fake = Mail::getFacadeRoot();
        Mail::shouldReceive('to')->once()->andThrow(new RuntimeException('SMTP fora do ar'));
        try {
            (new SendProgramNotification($notification->id))->handle(app(NotifyProgramPeople::class));
            $this->fail('A falha do envio deveria ser propagada para a fila tentar de novo.');
        } catch (RuntimeException) {
        }
        $this->assertNull($notification->refresh()->sent_at);
        Mail::swap($fake); // mail server back

        // Reprocessing queues it again; running the job twice still sends once.
        $this->postJson($this->url())->assertOk()->assertJsonPath('meta.queued', 2);
        $job = new SendProgramNotification($notification->id);
        $job->handle(app(NotifyProgramPeople::class));
        $job->handle(app(NotifyProgramPeople::class));
        Mail::assertSent(ProgramAssignmentMail::class, 1);
        $this->assertNotNull($notification->refresh()->sent_at);
        $this->getJson($this->url())->assertOk()->assertJsonPath('data.0.status', 'sent')
            ->assertJsonPath('data.1.status', 'pending');
    }

    public function test_job_skips_people_no_longer_responsible(): void
    {
        $this->actingAs($this->member('editor'), 'web');
        Queue::fake();
        $this->postJson($this->url())->assertOk();
        $notification = ProgramNotification::query()->where('person_id', $this->bruno->id)->firstOrFail();

        // Bruno was removed from the item before the queue ran.
        DB::table('person_program_item')->where('person_id', $this->bruno->id)->delete();
        (new SendProgramNotification($notification->id))->handle(app(NotifyProgramPeople::class));

        Mail::assertNothingSent();
        $this->assertModelMissing($notification);
    }

    public function test_only_published_future_programs_with_reachable_people_can_be_notified(): void
    {
        $this->actingAs($this->member('editor'), 'web');

        $this->program->update(['status' => 'draft']);
        $this->postJson($this->url())->assertUnprocessable()->assertJsonValidationErrors('status');

        $this->program->update(['status' => 'published', 'date' => '2026-11-19']);
        $this->postJson($this->url())->assertUnprocessable()->assertJsonValidationErrors('date');

        $this->program->update(['date' => '2026-11-20']); // today still counts
        Person::query()->update(['email' => null]);
        $this->postJson($this->url())->assertUnprocessable()->assertJsonValidationErrors('people');

        Mail::assertNothingSent();
        $this->assertSame(0, ProgramNotification::query()->count());
    }

    public function test_permissions_and_isolation_between_institutions(): void
    {
        $this->getJson($this->url())->assertUnauthorized();
        $this->postJson($this->url())->assertUnauthorized();

        $this->actingAs($this->member('viewer'), 'web');
        $this->getJson($this->url())->assertOk()->assertJsonPath('data.0.status', 'not_sent');
        $this->postJson($this->url())->assertForbidden();

        $other = Organization::factory()->create();
        $outsider = $this->member('admin', $other);
        $this->app['auth']->forgetGuards(); // the sanctum guard keeps the previous user between requests
        $this->actingAs($outsider, 'web');
        $this->getJson($this->url())->assertForbidden();
        $this->postJson($this->url())->assertForbidden();
        // The program id under the outsider's own institution is not found.
        $this->getJson($this->url(organization: $other))->assertNotFound();
        $this->postJson($this->url(organization: $other))->assertNotFound();

        $template = Program::factory()->create(['organization_id' => $this->organization->id, 'is_template' => true, 'date' => null]);
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->member('admin'), 'web');
        $this->postJson($this->url($template))->assertNotFound();

        Mail::assertNothingSent();
    }

    public function test_people_accept_an_optional_email(): void
    {
        $this->actingAs($this->member('editor'), 'web');
        $url = "/api/v1/organizations/{$this->organization->slug}/people";

        $this->postJson($url, ['name' => 'Eva', 'email' => 'não é e-mail'])->assertUnprocessable()->assertJsonValidationErrors('email');
        $id = $this->postJson($url, ['name' => 'Eva', 'email' => 'eva@example.com'])->assertCreated()
            ->assertJsonPath('data.email', 'eva@example.com')->json('data.id');
        $this->putJson("$url/$id", ['name' => 'Eva', 'email' => null])->assertOk()->assertJsonPath('data.email', null);
    }
}
