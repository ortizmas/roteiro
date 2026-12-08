import { useQuery } from '@tanstack/react-query'
import { useId, useState, type KeyboardEvent } from 'react'
import { listSongs, songsKey } from './api'
import { songDetail, type Song } from './song'
import { useDebouncedValue } from './useDebouncedValue'

type Props = {
  slug: string
  /** Nome do campo no formulário: o ProgramForm lê o valor com FormData, como nos outros campos. */
  name: string
  defaultValue: string
  required?: boolean
  autoFocus?: boolean
}

/**
 * Campo "Título" do item com autocompletar da biblioteca de músicas.
 * O texto continua livre (nem todo item é música); as sugestões só ajudam a preencher.
 * Teclado: ↑/↓ navegam, Enter escolhe, Esc fecha a lista.
 */
export default function SongTitleInput({ slug, name, defaultValue, required, autoFocus }: Props) {
  const id = useId()
  const [value, setValue] = useState(defaultValue)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const term = useDebouncedValue(value.trim())

  // A busca roda na API (a biblioteca pode ser grande), só com 2 letras ou mais.
  const suggestions = useQuery({
    queryKey: [...songsKey(slug), 'search', term],
    queryFn: ({ signal }) => listSongs(slug, { search: term, per_page: 8 }, signal),
    enabled: open && term.length >= 2,
    // Repetir a mesma busca logo em seguida usa o cache em vez de ir à API.
    staleTime: 30_000,
    retry: false,
  })
  // Não sugere o que já está escrito igualzinho no campo.
  const matches: Song[] = (suggestions.data?.data ?? []).filter((song) => song.title !== value.trim())
  const visible = open && term.length >= 2 && matches.length > 0
  const current = Math.min(active, matches.length - 1)

  function choose(song: Song) {
    setValue(song.title)
    setOpen(false)
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!visible) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive(Math.min(current + 1, matches.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(current - 1, 0))
    } else if (event.key === 'Enter') {
      // Com a lista aberta, Enter escolhe a música em vez de enviar o formulário.
      event.preventDefault()
      choose(matches[current])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return <span className="people-picker song-suggest">
    <input name={name} required={required} autoFocus={autoFocus} maxLength={255} autoComplete="off"
      role="combobox" aria-expanded={visible} aria-controls={id + '-list'} aria-autocomplete="list"
      aria-activedescendant={visible ? `${id}-option-${current}` : undefined}
      value={value} onKeyDown={onKeyDown} onBlur={() => setOpen(false)}
      onChange={(event) => { setValue(event.target.value); setActive(0); setOpen(true) }} />
    {visible && <ul className="people-picker-list" id={id + '-list'} role="listbox" aria-label="Músicas da biblioteca">
      {matches.map((song, index) => <li key={song.id} id={`${id}-option-${index}`} role="option"
        aria-selected={index === current} data-active={index === current}
        // preventDefault no mousedown evita o blur do campo antes do clique.
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(song)}>
        <span className="song-suggest-title">{song.title}</span>
        {songDetail(song) && <small>{songDetail(song)}</small>}
      </li>)}
    </ul>}
  </span>
}
