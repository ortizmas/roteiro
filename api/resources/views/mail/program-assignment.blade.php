<x-mail::message>
# Olá, {{ $personName }}

Você está escalado em **{{ $programTitle }}**, de {{ $organizationName }}.

**Data:** {{ $date }}@if ($startTime) às {{ $startTime }}@endif

@if ($location)
**Local:** {{ $location }}

@endif
Você é responsável por:

@foreach ($lines as $line)
- {{ $line }}
@endforeach

@if ($url)
<x-mail::button :url="$url">
Ver programa
</x-mail::button>
@endif

Em caso de dúvida ou impedimento, fale com a equipe de {{ $organizationName }}.
</x-mail::message>
