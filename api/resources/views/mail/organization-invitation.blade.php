<x-mail::message>
# Você foi convidado para {{ $organizationName }}

@if ($inviterName)
{{ $inviterName }} convidou você para participar de **{{ $organizationName }}** no Roteiro com o papel **{{ $roleLabel }}**.
@else
Você foi convidado para participar de **{{ $organizationName }}** no Roteiro com o papel **{{ $roleLabel }}**.
@endif

<x-mail::button :url="$url">
Ver convite
</x-mail::button>

O convite vale até {{ $expiresAt }} e só pode ser usado uma vez. Entre (ou crie sua conta) com este mesmo e-mail para aceitar.

Se você não esperava este convite, ignore esta mensagem.
</x-mail::message>
