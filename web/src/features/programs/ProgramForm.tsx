import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { client } from '../auth/session'
import { errorMessage, write } from '../organizations/management'

import { itemStatuses, programStatuses, type Item, type Person, type Program, type Section } from './program'

type Field = { name: string; label: string; type?: string; required?: boolean; options?: Record<string, string> }

const title: Field = { name: 'title', label: 'Título', required: true }
const start: Field = { name: 'start_time', label: 'Horário de início', type: 'time' }
const fields: Record<'program' | 'section' | 'item', Field[]> = {
  program: [title, { name: 'date', label: 'Data', type: 'date', required: true }, start,
    { name: 'location', label: 'Local' }, { name: 'status', label: 'Status', options: programStatuses }],
  section: [title],
  item: [title, start, { name: 'duration_minutes', label: 'Duração em minutos', type: 'number' },
    { name: 'notes', label: 'Observações' }, { name: 'status', label: 'Status', options: itemStatuses }],
}

export default function ProgramForm({ kind, method, url, record, parentId, peopleUrl, label, onSaved, onCancel }: {
  kind: keyof typeof fields; method: 'post' | 'put' | 'patch'; url: string
  record?: Program | Section | Item; parentId?: number; peopleUrl?: string
  label: string; onSaved: (id: number) => Promise<void>; onCancel?: () => void
}) {
  const [selected, setSelected] = useState(() => record && 'people' in record ? record.people.map((person) => person.id) : [])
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
  const save = useMutation({
    mutationFn: (values: Record<string, unknown>) => write(method, url, values),
    onSuccess: async ({ data }: { data: { data: { id: number } } }) => onSaved(data.data.id),
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = new FormData(event.currentTarget)
    const values: Record<string, unknown> = Object.fromEntries(fields[kind].map(({ name }) => [name, input.get(name) || null]))
    if (parentId !== undefined) values.parent_id = parentId
    if (peopleUrl) values.person_ids = selected
    save.mutate(values)
  }

  return <form onSubmit={submit}>
    <fieldset disabled={save.isPending}>
      <legend>{label}</legend>
      {fields[kind].map((field) => {
        const value = record?.[field.name as keyof typeof record]
        return <div key={field.name}>
          <label>{field.label}{' '}
            {field.options ? <select name={field.name} defaultValue={value ?? Object.keys(field.options)[0]}>
              {Object.entries(field.options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
            </select> : <input name={field.name} type={field.type ?? 'text'} required={field.required}
              min={field.type === 'number' ? 1 : undefined} defaultValue={value ?? ''} />}
          </label>
          {errorMessage(save.error, field.name) && <p role="alert">{errorMessage(save.error, field.name)}</p>}
        </div>
      })}
      {peopleUrl && <div>
        {people.isPending && <p role="status">Carregando responsáveis…</p>}
        {people.isError && <p role="alert">{errorMessage(people.error)} <button type="button" onClick={() => void people.refetch()}>Tentar novamente</button></p>}
        {people.data && <label>Responsáveis{' '}
          <select multiple value={selected.map(String)} onChange={(event) =>
            setSelected(Array.from(event.target.selectedOptions, (option) => Number(option.value)))}>
            {people.data.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>}
        {selected.map((id, index) => errorMessage(save.error, 'person_ids.' + index)
          && <p key={id} role="alert">{errorMessage(save.error, 'person_ids.' + index)}</p>)}
      </div>}
      <button disabled={Boolean(peopleUrl && !people.isSuccess)}>Salvar</button>{' '}
      {onCancel && <button type="button" onClick={onCancel}>Cancelar</button>}
    </fieldset>
    {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
  </form>
}
