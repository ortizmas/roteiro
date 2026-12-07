import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useRef, useState, type FormEvent } from 'react'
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
    { name: 'status', label: 'Status', options: itemStatuses }, { name: 'notes', label: 'Observações' }],
}

export default function ProgramForm({ kind, method, url, record, parentId, peopleUrl, label, onSaved, onCancel }: {
  kind: keyof typeof fields; method: 'post' | 'put' | 'patch'; url: string
  record?: Program | Section | Item; parentId?: number; peopleUrl?: string
  label: string; onSaved: (id?: number) => Promise<void>; onCancel?: () => void
}) {
  const batch = kind === 'item' && method === 'post'
  const cache = useQueryClient()
  const notesId = useId()
  const nextRow = useRef(1)
  const [rows, setRows] = useState([0])
  const [selected, setSelected] = useState<Record<number, number[]>>(() => ({
    0: record && 'people' in record ? record.people.map((person) => person.id) : [],
  }))
  const [newPersonRow, setNewPersonRow] = useState<number>()
  const [personName, setPersonName] = useState('')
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
      setNewPersonRow(undefined)
      await cache.invalidateQueries({ queryKey: ['organizations'] })
    },
  })
  const save = useMutation({
    mutationFn: (values: Record<string, unknown>) => write(method, batch ? url + '/batch' : url, values),
    onSuccess: async ({ data }) => onSaved(batch ? undefined : data.data.id),
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newPersonRow !== undefined || createPerson.isPending) return
    const input = new FormData(event.currentTarget)
    const items = rows.map((row) => {
      const values: Record<string, unknown> = Object.fromEntries(fields[kind].map(({ name }) => [name, input.get(row + '-' + name) || null]))
      if (parentId !== undefined) values.parent_id = parentId
      if (peopleUrl) values.person_ids = selected[row] ?? []
      return values
    })
    save.mutate(batch ? { items } : items[0])
  }

  return <form onSubmit={submit}>
    {rows.map((row, index) => {
      const fieldError = (field: string) => errorMessage(save.error, batch ? `items.${index}.${field}` : field)
      return <fieldset className={kind === 'item' ? 'program-item-fields' : undefined} key={row} disabled={save.isPending || createPerson.isPending}>
        <legend>{batch ? `${parentId === undefined ? 'Item' : 'Subitem'} ${index + 1}` : label}</legend>
        {fields[kind].map((field) => {
          const value = record?.[field.name as keyof typeof record]
          const name = row + '-' + field.name
          if (field.name === 'notes') {
            const popupId = notesId + '-' + row
            return <div key={field.name} className="program-item-notes-field">
              <span className="program-field-label">Observações</span>
              <button type="button" popoverTarget={popupId}>Editar observações</button>
              {fieldError(field.name) && <p role="alert">{fieldError(field.name)}</p>}
              <div className="program-notes-popup" popover="auto" id={popupId}>
                <label>Observações do item
                  <textarea name={name} rows={5} maxLength={16000} defaultValue={value ?? ''} />
                </label>
                <button type="button" popoverTarget={popupId} popoverTargetAction="hide">Concluir</button>
              </div>
            </div>
          }
          return <div key={field.name}>
            <label>{field.label}{' '}
              {field.options ? <select name={name} defaultValue={value ?? Object.keys(field.options)[0]}>
                {Object.entries(field.options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
              </select> : <input name={name} type={field.type ?? 'text'} required={field.required}
                min={field.type === 'number' ? 1 : undefined} defaultValue={value ?? ''} />}
            </label>
            {fieldError(field.name) && <p role="alert">{fieldError(field.name)}</p>}
          </div>
        })}
        {peopleUrl && <div className="program-item-people-field">
          {people.isPending && <p role="status">Carregando responsáveis…</p>}
          {people.isError && <p role="alert">{errorMessage(people.error)} <button type="button" onClick={() => void people.refetch()}>Tentar novamente</button></p>}
          {people.data && <label>Responsáveis{' '}
            <select multiple size={2} value={(selected[row] ?? []).map(String)} onChange={(event) => {
              const ids = Array.from(event.target.selectedOptions, (option) => Number(option.value))
              setSelected((current) => ({ ...current, [row]: ids }))
            }}>
              {people.data.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>}
          {(selected[row] ?? []).map((id, index) => fieldError('person_ids.' + index)
            && <p key={id} role="alert">{fieldError('person_ids.' + index)}</p>)}
          {newPersonRow === row ? <div>
            <label>Nome do responsável <input maxLength={255} value={personName} onChange={(event) => setPersonName(event.target.value)} /></label>
            {createPerson.isError && <p role="alert">{errorMessage(createPerson.error, 'name') ?? errorMessage(createPerson.error)}</p>}
            <button type="button" disabled={!personName.trim() || !people.isSuccess}
              onClick={() => createPerson.mutate({ row, name: personName.trim() })}>Cadastrar e selecionar</button>
            <button type="button" onClick={() => setNewPersonRow(undefined)}>Cancelar cadastro</button>
          </div> : <button type="button" disabled={newPersonRow !== undefined} onClick={() => {
            createPerson.reset()
            setPersonName('')
            setNewPersonRow(row)
          }}>Novo responsável</button>}
        </div>}
        {batch && rows.length > 1 && <button type="button" disabled={newPersonRow !== undefined} onClick={() => {
          save.reset()
          setRows((current) => current.filter((id) => id !== row))
        }}>Remover linha</button>}
      </fieldset>
    })}
    <div className="member-role-actions">
      {batch && <button type="button" disabled={rows.length >= 50 || save.isPending} onClick={() => {
        const row = nextRow.current++
        setRows((current) => [...current, row])
      }}>Adicionar outra linha</button>}
      <button disabled={save.isPending || newPersonRow !== undefined || Boolean(peopleUrl && !people.isSuccess)}>
        {batch ? 'Salvar itens' : 'Salvar'}
      </button>
      {onCancel && <button type="button" disabled={save.isPending || createPerson.isPending} onClick={onCancel}>Cancelar</button>}
    </div>
    {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
  </form>
}
