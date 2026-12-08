{{-- Template of the program PDF (rendered by dompdf). {{ }} escapes every value coming from users. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>{{ $program->title }}</title>
    <style>
        @page { margin: 28mm 18mm 22mm; }
        body { font-family: 'DejaVu Sans', sans-serif; font-size: 11pt; color: #1f2933; }
        h1 { font-size: 18pt; margin: 0 0 4pt; }
        .headline { color: #52606d; margin: 0 0 14pt; }
        h2 { font-size: 13pt; margin: 16pt 0 6pt; padding-bottom: 3pt; border-bottom: 1px solid #cbd2d9; }
        table { width: 100%; border-collapse: collapse; }
        td { vertical-align: top; padding: 3pt 0; }
        td.time { width: 44pt; color: #52606d; }
        .subitem td.title { padding-left: 14pt; }
        .meta { color: #52606d; font-size: 9.5pt; }
        .pending { color: #b44d12; font-size: 9pt; }
        .notes { color: #52606d; font-size: 9.5pt; font-style: italic; }
    </style>
</head>
<body>
    <h1>{{ $program->title }}</h1>
    <p class="headline">{{ $headline }}</p>

    @foreach ($program->sections as $section)
        <h2>{{ $section->title }}</h2>
        <table>
            @foreach ($section->items as $item)
                @include('exports.program-pdf-item', ['item' => $item, 'subitem' => false])
                @foreach ($item->children as $child)
                    @include('exports.program-pdf-item', ['item' => $child, 'subitem' => true])
                @endforeach
            @endforeach
        </table>
    @endforeach
</body>
</html>
