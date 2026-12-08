{{-- One row of the PDF: an item or a subitem (subitems get an indent). --}}
<tr class="{{ $subitem ? 'subitem' : 'item' }}">
    <td class="time">{{ $item->start_time === null ? '' : substr($item->start_time, 0, 5) }}</td>
    <td class="title">
        {{ $subitem ? '◦' : '•' }} {{ $item->title }}
        @if ($item->duration_minutes !== null)
            <span class="meta">({{ $item->duration_minutes }} min)</span>
        @endif
        @if ($item->status === 'pending')
            <span class="pending">pendente</span>
        @endif
        @if ($item->people->isNotEmpty())
            <br><span class="meta">Responsáveis: {{ $item->people->pluck('name')->implode(', ') }}</span>
        @endif
        @if ($item->notes !== null && trim($item->notes) !== '')
            <br><span class="notes">{!! nl2br(e($item->notes)) !!}</span>
        @endif
    </td>
</tr>
