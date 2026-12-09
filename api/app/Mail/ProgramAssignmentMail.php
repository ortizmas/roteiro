<?php

declare(strict_types=1);

namespace App\Mail;

use App\Models\Person;
use App\Models\Program;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a person which items of a program they are responsible for. */
class ProgramAssignmentMail extends Mailable
{
    use Queueable, SerializesModels;

    /** @param list<array{label: string, start_time: string|null}> $assignments */
    public function __construct(public Program $program, public Person $person, public array $assignments) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Você está escalado: '.$this->program->title.' ('.$this->date().')');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.program-assignment', with: [
            'personName' => $this->person->name,
            'organizationName' => $this->program->organization->name,
            'programTitle' => $this->program->title,
            'date' => $this->date(),
            'startTime' => $this->program->start_time === null ? null : substr((string) $this->program->start_time, 0, 5),
            'location' => $this->program->location,
            'lines' => array_map(fn (array $line): string => $line['label'], $this->assignments),
            'url' => $this->publicUrl(),
        ]);
    }

    /** Link to the public page, only when the program has one (it is published at this point). */
    public function publicUrl(): ?string
    {
        return $this->program->public_token === null ? null
            : rtrim((string) config('app.frontend_url'), '/').'/p/'.$this->program->public_token;
    }

    private function date(): string
    {
        return implode('/', array_reverse(explode('-', substr((string) $this->program->date, 0, 10))));
    }
}
