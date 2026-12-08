<?php

declare(strict_types=1);

namespace App\Mail;

use App\Models\OrganizationInvitation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrganizationInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public const ROLE_LABELS = ['admin' => 'Administrador', 'editor' => 'Editor', 'viewer' => 'Leitor'];

    public function __construct(public OrganizationInvitation $invitation, public string $token) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Convite para '.$this->invitation->organization->name.' no Roteiro');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.organization-invitation', with: [
            'organizationName' => $this->invitation->organization->name,
            'roleLabel' => self::ROLE_LABELS[$this->invitation->role],
            'inviterName' => $this->invitation->inviter?->name,
            'expiresAt' => $this->invitation->expires_at->timezone('America/Sao_Paulo')->format('d/m/Y \à\s H:i'),
            'url' => $this->acceptUrl(),
        ]);
    }

    /** Link to the React page that shows and accepts the invitation. */
    public function acceptUrl(): string
    {
        return rtrim((string) config('app.frontend_url'), '/').'/convites/'.$this->token;
    }
}
