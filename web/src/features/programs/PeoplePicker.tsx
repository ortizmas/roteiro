import { useId, useRef, useState, type KeyboardEvent } from 'react'
import type { Person } from './program'

type Props = {
  label: string
  people: Person[]
  selected: number[]
  onChange: (ids: number[]) => void
  // Quando informado, permite cadastrar uma pessoa nova com o texto digitado na busca.
  onCreate?: (name: string) => void
}

// Ignora acentos e maiúsculas na busca: "joao" encontra "João".
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Multiselect com pesquisa (padrão "combobox"): as pessoas escolhidas aparecem como etiquetas
 * e o campo de texto filtra a lista. Teclado: ↑/↓ navegam, Enter marca/desmarca,
 * Esc fecha a lista e Backspace com a busca vazia remove a última pessoa.
 */
export default function PeoplePicker({ label, people, selected, onChange, onCreate }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  // Valores derivados: calculados a cada renderização em vez de guardados em estado.
  const term = normalize(query.trim())
  const matches = people.filter((person) => normalize(person.name).includes(term))
  const canCreate = Boolean(onCreate && term && !people.some((person) => normalize(person.name) === term))
  const optionCount = matches.length + (canCreate ? 1 : 0)
  const current = Math.min(active, optionCount - 1)
  const chosen = selected
    .map((personId) => people.find((person) => person.id === personId))
    .filter((person): person is Person => person !== undefined)

  function toggle(personId: number) {
    onChange(selected.includes(personId) ? selected.filter((value) => value !== personId) : [...selected, personId])
    setQuery('')
    setActive(0)
    input.current?.focus()
  }
  function choose(index: number) {
    if (index < matches.length) toggle(matches[index].id)
    else if (canCreate) {
      onCreate!(query.trim())
      setQuery('')
    }
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive(Math.min(current + 1, optionCount - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(current - 1, 0))
    } else if (event.key === 'Enter') {
      // Sem isto, o Enter enviaria o formulário inteiro.
      event.preventDefault()
      if (open && optionCount > 0) choose(current)
    } else if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'Backspace' && !query && selected.length > 0) {
      onChange(selected.slice(0, -1))
    }
  }

  return <div className="people-picker" onBlur={(event) => {
    // Fecha só quando o foco sai do componente inteiro (não ao clicar numa etiqueta, por exemplo).
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }}>
    <label className="program-field-label" htmlFor={id + '-input'}>{label}</label>
    <div className="people-picker-box" onClick={() => input.current?.focus()}>
      {chosen.map((person) => <span key={person.id} className="people-picker-chip">
        {person.name}
        <button type="button" aria-label={`Remover ${person.name}`} onClick={() => toggle(person.id)}>×</button>
      </span>)}
      <input id={id + '-input'} ref={input} role="combobox" autoComplete="off"
        aria-expanded={open} aria-controls={id + '-list'} aria-autocomplete="list"
        aria-activedescendant={open && optionCount > 0 ? `${id}-option-${current}` : undefined}
        placeholder={chosen.length ? 'Adicionar…' : 'Buscar pessoa…'} value={query}
        onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true) }}
        onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
    </div>
    {open && <ul className="people-picker-list" id={id + '-list'} role="listbox" aria-multiselectable="true">
      {matches.map((person, index) => <li key={person.id} id={`${id}-option-${index}`} role="option"
        aria-selected={selected.includes(person.id)} data-active={index === current}
        // preventDefault no mousedown mantém o foco no campo de busca.
        onMouseDown={(event) => event.preventDefault()} onClick={() => toggle(person.id)}>
        {person.name}
      </li>)}
      {canCreate && <li id={`${id}-option-${matches.length}`} role="option" aria-selected={false}
        data-active={current === matches.length} className="people-picker-create"
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(matches.length)}>
        + Cadastrar “{query.trim()}”
      </li>}
      {optionCount === 0 && <li className="people-picker-empty">
        {people.length === 0 ? 'Nenhuma pessoa cadastrada. Digite um nome para cadastrar.' : 'Nenhuma pessoa encontrada.'}
      </li>}
    </ul>}
  </div>
}
