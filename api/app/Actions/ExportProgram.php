<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Person;
use App\Models\Program;
use App\Models\ProgramItem;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Turns a program into shareable formats: text for WhatsApp and a PDF file.
 * Both follow the persisted order (position, then id) of sections, items and subitems.
 */
class ExportProgram
{
    public function whatsapp(Program $program): string
    {
        $program = $this->loadStructure($program);
        $lines = ['*'.$this->clean($program->title).'*', $this->headline($program)];

        foreach ($program->sections as $section) {
            $lines[] = '';
            $lines[] = '*'.$this->clean($section->title).'*';

            foreach ($section->items as $item) {
                $lines[] = '• '.$this->itemLine($item);
                $lines = [...$lines, ...$this->notesLines($item, '   ')];

                foreach ($item->children as $child) {
                    $lines[] = '   ◦ '.$this->itemLine($child);
                    $lines = [...$lines, ...$this->notesLines($child, '      ')];
                }
            }
        }

        return implode("\n", $lines);
    }

    /** HTML used to build the PDF. It is public so tests can check the content in plain text. */
    public function html(Program $program): string
    {
        return view('exports.program-pdf', [
            'program' => $this->loadStructure($program),
            'headline' => $this->headline($program),
        ])->render();
    }

    public function pdf(Program $program): string
    {
        $options = new Options;
        // DejaVu Sans ships with dompdf and covers accents and symbols like "•".
        $options->setDefaultFont('DejaVu Sans');
        // The PDF only uses our own HTML: never fetch remote files.
        $options->setIsRemoteEnabled(false);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($this->html($program), 'UTF-8');
        $dompdf->setPaper('A4');
        $dompdf->render();

        return (string) $dompdf->output();
    }

    public function filename(Program $program): string
    {
        return Str::slug($program->title).'-'.$program->date.'.pdf';
    }

    /** Loads the same ordered structure used by the program detail. */
    private function loadStructure(Program $program): Program
    {
        return $program->load(['sections.items' => fn ($items) => $items
            ->whereNull('parent_id')->orderBy('position')->orderBy('id')->with(['people', 'children.people'])]);
    }

    /** Ex.: "Sábado, 21/11/2026 · 09:00 · Templo". */
    public function headline(Program $program): string
    {
        $date = Carbon::parse($program->date)->locale('pt_BR');
        $parts = [Str::ucfirst($date->isoFormat('dddd, DD/MM/YYYY'))];

        if ($program->start_time !== null) {
            $parts[] = substr($program->start_time, 0, 5);
        }

        if ($program->location !== null && $program->location !== '') {
            $parts[] = $this->clean($program->location);
        }

        return implode(' · ', $parts);
    }

    /** Ex.: "10:15 Adoração Infantil (10 min) — Josy Aquino (pendente)". */
    private function itemLine(ProgramItem $item): string
    {
        $line = $item->start_time === null ? '' : substr($item->start_time, 0, 5).' ';
        $line .= $this->clean($item->title);

        if ($item->duration_minutes !== null) {
            $line .= " ({$item->duration_minutes} min)";
        }

        if ($item->people->isNotEmpty()) {
            $line .= ' — '.$item->people->map(fn (Person $person): string => $this->clean($person->name))->implode(', ');
        }

        if ($item->status === 'pending') {
            $line .= ' _(pendente)_';
        }

        return $line;
    }

    /** @return list<string> */
    private function notesLines(ProgramItem $item, string $indent): array
    {
        if ($item->notes === null || trim($item->notes) === '') {
            return [];
        }

        // Italic in WhatsApp only works inside one line, so each line gets its own underscores.
        return array_values(array_map(
            fn (string $line): string => $indent.'_'.trim($line).'_',
            array_filter(preg_split('/\R/', $item->notes) ?: [], fn (string $line): bool => trim($line) !== ''),
        ));
    }

    /** Collapses line breaks and extra spaces so a title never breaks the WhatsApp layout. */
    private function clean(string $text): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }
}
