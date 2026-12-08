import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { client } from '../auth/session'
import { errorMessage, write } from '../organizations/management'

import PeoplePicker from './PeoplePicker'
import { itemStatuses, programStatuses, type Item, type Person, type Program, type Section } from './program'

// initial: opção que vem marcada ao cadastrar (na edição vale o valor salvo).
type Field = { name: string; label: string; type?: string; required?: boolean; options?: Record<string, string>; initial?: string }

const title: Field = { name: 'title', label: 'Título', required: true }
const start: Field = { name: 'start_time', label: 'Horário de início', type: 'time' }
const fields: Record<'program' | 'section' | 'item', Field[]> = {
  program: [title, { name: 'date', label: 'Data', type: 'date', required: true }, start,
    { name: 'location', label: 'Local' }, { name: 'status', label: 'Status', options: programStatuses }],
  section: [title],
  item: [title, start, { name: 'duration_minutes', label: 'Duração (min)', type: 'number' },
    { name: 'status', label: 'Status', options: itemStatuses, initial: 'confirmed' }, { name: 'notes', label: 'Observações' }],
}

// Soma minutos a um horário "HH:MM" e devolve no mesmo formato (passando da meia-noite, volta para 00:00).
function addMinutes(time: string, minutes: number) {
  const [hours, mins] = time.split(':').map(Number)
  const total = (hours * 60 + mins + minutes) % (24 * 60)
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0')
}

export default function ProgramForm({ kind, method, url, record, parentId, peopleUrl, label, onSaved, onCancel }: {
  kind: keyof typeof fields; method: 'post' | 'put' | 'patch'; url: string
  record?: Program | Section | Item; parentId?: number; peopleUrl?: string
  label: string; onSaved: (id?: number) => Promise<void>; onCancel?: () => void
}) {
  const batch = kind === 'item' && method === 'post'
  const noun = parentId === undefined ? 'item' : 'subitem'
  const nounPlural = parentId === undefined ? 'itens' : 'subitens'
  const cache = useQueryClient()
  const form = useRef<HTMLFormElement>(null)
  const nextRow = useRef(1)
  const [rows, setRows] = useState([0])
  // Horário sugerido para cada linha nova, calculado a partir da linha anterior.
  const [suggestedStart, setSuggestedStart] = useState<Record<number, string>>({})
  const [selected, setSelected] = useState<Record<number, number[]>>(() => ({
    0: record && 'people' in record ? record.people.map((person) => person.id) : [],
  }))
  const people = useQuery({
    queryKey: ['program-people', peopleUrl],
    enabled: Boolean(peopleUrl),
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const result: Person[] = []
      let page = 1
      let last: number
      do {
        const { data } = await client.get<{ data: Person[]; meta: { last_page: number } }>(peopleUrl!, { signal, params: { page } })
        result.push(...data.data)
        last = data.meta.last_page
      } while (++page <= last)
      return result
    },
  })
  const createPerson = useMutation({
    mutationFn: ({ name }: { row: number; name: string }) =>
      write('post', peopleUrl!, { name }),
    onSuccess: async ({ data }: { data: { data: Person } }, { row }) => {
      await cache.cancelQueries({ queryKey: ['program-people', peopleUrl] })
      cache.setQueryData<Person[]>(['program-people', peopleUrl], (current) => [...(current ?? []), data.data])
      setSelected((current) => ({ ...current, [row]: [...(current[row] ?? []), data.data.id] }))
      await cache.invalidateQueries({ queryKey: ['organizations'] })
    },
  })
  const save = useMutation({
    mutationFn: (values: Record<string, unknown>) => write(method, batch ? url + '/batch' : url, values),
    onSuccess: async ({ data }) => onSaved(batch ? undefined : data.data.id),
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createPerson.isPending) return
    const input = new FormData(event.currentTarget)
    const items = rows.map((row) => {
      const values: Record<string, unknown> = Object.fromEntries(fields[kind].map(({ name }) => [name, input.get(row + '-' + name) || null]))
      if (parentId !== undefined) values.parent_id = parentId
      if (peopleUrl) values.person_ids = selected[row] ?? []
      return values
    })
    save.mutate(batch ? { items } : items[0])
  }
  function addRow() {
    // Lê o que já foi digitado na última linha: se ela tem início e duração,
    // a próxima começa quando ela termina. Os campos não são controlados pelo React,
    // por isso lemos os valores direto do formulário com FormData.
    const last = rows[rows.length - 1]
    const input = new FormData(form.current!)
    const lastStart = String(input.get(last + '-start_time') ?? '')
    const lastDuration = Number(input.get(last + '-duration_minutes'))
    const row = nextRow.current++
    if (lastStart && lastDuration > 0) {
      setSuggestedStart((current) => ({ ...current, [row]: addMinutes(lastStart, lastDuration) }))
    }
    setRows((current) => [...current, row])
  }

  return <form ref={form} onSubmit={submit}>
    {rows.map((row, index) => {
      const fieldError = (field: string) => errorMessage(save.error, batch ? `items.${index}.${field}` : field)
      return <fieldset className={kind === 'item' ? 'program-item-fields' : undefined} key={row} disabled={save.isPending || createPerson.isPending}>
        <legend>{batch ? `${parentId === undefined ? 'Item' : 'Subitem'} ${index + 1}` : label}</legend>
        {fields[kind].filter((field) => field.name !== 'notes').map((field) => {
          const value = record?.[field.name as keyof typeof record]
          const name = row + '-' + field.name
          const defaultValue = field.name === 'start_time' && suggestedStart[row] ? suggestedStart[row] : value ?? ''
          return <div key={field.name} className={'program-field-' + field.name}>
            <label>{field.label}{' '}
              {field.options ? <select name={name} defaultValue={value ?? field.initial ?? Object.keys(field.options)[0]}>
                {Object.entries(field.options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
              </select> : <input name={name} type={field.type ?? 'text'} required={field.required}
                // O título recebe o foco ao abrir o formulário e a cada linha nova.
                autoFocus={field.name === 'title'}
                min={field.type === 'number' ? 1 : undefined} inputMode={field.type === 'number' ? 'numeric' : undefined}
                placeholder={field.name === 'duration_minutes' ? 'Ex.: 10' : undefined}
                defaultValue={defaultValue} />}
            </label>
            {fieldError(field.name) && <p role="alert">{fieldError(field.name)}</p>}
          </div>
        })}
        {peopleUrl && <div className="program-item-people-field">
          {people.isPending && <p role="status">Carregando responsáveis…</p>}
          {people.isError && <p role="alert">{errorMessage(people.error)} <button type="button" onClick={() => void people.refetch()}>Tentar novamente</button></p>}
          {people.data && <PeoplePicker label="Responsáveis" people={people.data} selected={selected[row] ?? []}
            onChange={(ids) => setSelected((current) => ({ ...current, [row]: ids }))}
            onCreate={(name) => createPerson.mutate({ row, name })} />}
          {createPerson.isPending && createPerson.variables?.row === row && <p role="status">Cadastrando responsável…</p>}
          {createPerson.isError && createPerson.variables?.row === row
            && <p role="alert">{errorMessage(createPerson.error, 'name') ?? errorMessage(createPerson.error)}</p>}
          {(selected[row] ?? []).map((id, index) => fieldError('person_ids.' + index)
            && <p key={id} role="alert">{fieldError('person_ids.' + index)}</p>)}
        </div>}
        {kind === 'item' && <div className="program-item-notes-field">
          <label>Observações{' '}
            <textarea name={row + '-notes'} rows={2} maxLength={16000} placeholder="Orientações, músicas, recados para a equipe…"
              defaultValue={record && 'notes' in record ? record.notes ?? '' : ''} />
          </label>
          {fieldError('notes') && <p role="alert">{fieldError('notes')}</p>}
        </div>}
        {batch && rows.length > 1 && <button type="button" onClick={() => {
          save.reset()
          setRows((current) => current.filter((id) => id !== row))
        }}>Remover {noun} {index + 1}</button>}
      </fieldset>
    })}
    <div className="member-role-actions program-form-actions">
      {batch && <button type="button" disabled={rows.length >= 50 || save.isPending} onClick={addRow}>
        Adicionar outro {noun}
      </button>}
      <button disabled={save.isPending || createPerson.isPending || Boolean(peopleUrl && !people.isSuccess)}>
        {batch ? (rows.length > 1 ? `Salvar ${rows.length} ${nounPlural}` : `Salvar ${noun}`) : 'Salvar'}
      </button>
      {onCancel && <button type="button" disabled={save.isPending || createPerson.isPending} onClick={onCancel}>Cancelar</button>}
    </div>
    {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
  </form>
}
