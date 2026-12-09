import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import ActionIcon from '../../components/ActionIcon'
import Avatar from '../../components/Avatar'
import EmptyState from '../../components/EmptyState'
import IconButton from '../../components/IconButton'
import Pagination from '../../components/Pagination'
import { RecordList, RecordRow } from '../../components/RecordList'
import TextField from '../../components/TextField'
import { deletePerson, listPeople, peopleKey, savePerson } from './api'
import { errorMessage } from './management'
import { emptyPerson, peopleCount, phoneHref, toPersonFields, type Person, type PersonFields } from './people'

// O formulário aparece em um lugar só por vez: no topo (nova pessoa) ou no lugar da linha (edição).
type FormState = { mode: 'create' } | { mode: 'edit'; person: Person }

// Área "Pessoas": tela de referência do design system (veja docs/DESIGN-SYSTEM.md).
// Todos os membros consultam; admin e editor cadastram, editam e excluem.
export default function OrganizationPeople({ slug, canManage }: { slug: string; canManage: boolean }) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<FormState>()
  const [removing, setRemoving] = useState<number>()
  const [feedback, setFeedback] = useState('')

  const people = useQuery({
    queryKey: [...peopleKey(slug), page],
    queryFn: ({ signal }) => listPeople(slug, page, signal),
    // Ao trocar de página, a lista anterior fica na tela até a nova chegar (sem "piscar").
    placeholderData: keepPreviousData,
    retry: false,
  })

  const save = useMutation({
    mutationFn: ({ fields, id }: { fields: PersonFields; id?: number }) => savePerson(slug, fields, id),
    onSuccess: async (person, { id }) => {
      setFeedback(id === undefined ? `Pessoa cadastrada: ${person.name}.` : `Dados atualizados: ${person.name}.`)
      setForm(undefined)
      await cache.invalidateQueries({ queryKey: peopleKey(slug) })
    },
  })
  const remove = useMutation({
    mutationFn: (person: Person) => deletePerson(slug, person.id),
    onSuccess: async (_, person) => {
      setFeedback(`Pessoa excluída: ${person.name}.`)
      setRemoving(undefined)
      if (form?.mode === 'edit' && form.person.id === person.id) setForm(undefined)
      // Era a última pessoa da página: volta uma página para não mostrar uma página vazia.
      if (people.data?.data.length === 1) setPage(Math.max(1, page - 1))
      await cache.invalidateQueries({ queryKey: peopleKey(slug) })
    },
  })

  // Abrir ou fechar um formulário limpa mensagens antigas, para não confundir com a ação nova.
  function openForm(next: FormState | undefined) {
    save.reset()
    remove.reset()
    setFeedback('')
    setRemoving(undefined)
    setForm(next)
  }

  const busy = save.isPending || remove.isPending
  const list = people.data?.data ?? []
  const formProps = {
    pending: save.isPending,
    error: save.error,
    onCancel: () => openForm(undefined),
  }

  return <section className="people">
    <div className="ui-toolbar">
      <p className="ui-toolbar-summary">{people.data ? peopleCount(people.data.meta.total) : 'Pessoas da instituição'}</p>
      {/* Com o formulário de cadastro aberto, o botão some: o próprio formulário já é a ação. */}
      {canManage && form?.mode !== 'create' && <button type="button" className="ui-primary"
        onClick={() => openForm({ mode: 'create' })}>
        <ActionIcon name="add" /> Nova pessoa
      </button>}
    </div>

    {form?.mode === 'create' && <PersonForm {...formProps}
      onSubmit={(fields) => save.mutate({ fields })} />}

    {feedback && <p role="status" className="ui-notice">{feedback}</p>}
    {remove.isError && <p role="alert" className="ui-notice">{errorMessage(remove.error)}</p>}

    {people.isPending && <>
      <p role="status" className="ui-visually-hidden">Carregando pessoas…</p>
      <ul className="record-list" aria-hidden="true">
        {[0, 1, 2].map((row) => <li key={row} className="record-row ui-skeleton-row">
          <span className="ui-avatar ui-skeleton" /><span className="ui-skeleton" />
        </li>)}
      </ul>
    </>}

    {people.isError && <div role="alert" className="ui-notice">
      {errorMessage(people.error)}{' '}
      <button type="button" onClick={() => void people.refetch()}>Tentar novamente</button>
    </div>}

    {people.data && list.length === 0 && <EmptyState icon="people" title="Nenhuma pessoa cadastrada"
      action={canManage && form?.mode !== 'create' && <button type="button" onClick={() => openForm({ mode: 'create' })}>
        <ActionIcon name="add" /> Cadastrar a primeira pessoa
      </button>}>
      {canManage
        ? 'Cadastre quem participa dos programas. Com o e-mail, a pessoa recebe um aviso quando for escalada.'
        : 'As pessoas cadastradas pela equipe aparecerão aqui.'}
    </EmptyState>}

    {list.length > 0 && <RecordList label="Pessoas">
      {list.map((person) => form?.mode === 'edit' && form.person.id === person.id
        ? <li key={person.id} className="record-row record-row-editing">
          <PersonForm {...formProps} person={person} onSubmit={(fields) => save.mutate({ fields, id: person.id })} />
        </li>
        : <RecordRow key={person.id} leading={<Avatar name={person.name} />} title={person.name}
          detail={<PersonContact person={person} />}
          actions={canManage && (removing === person.id
            ? <span className="ui-confirm" role="group" aria-label={'Excluir ' + person.name}
              onKeyDown={(event) => { if (event.key === 'Escape') setRemoving(undefined) }}>
              <span>Excluir esta pessoa?</span>
              <button type="button" className="ui-danger" disabled={busy} onClick={() => remove.mutate(person)}>
                {remove.isPending ? 'Excluindo…' : 'Excluir'}
              </button>
              {/* O foco vai para "Cancelar": a ação segura fica no Enter. */}
              <button type="button" autoFocus disabled={busy} onClick={() => setRemoving(undefined)}>Cancelar</button>
            </span>
            : <>
              <IconButton icon="edit" label={'Editar ' + person.name} disabled={busy}
                onClick={() => openForm({ mode: 'edit', person })} />
              <IconButton icon="delete" tone="danger" label={'Excluir ' + person.name} disabled={busy}
                onClick={() => { openForm(undefined); setRemoving(person.id) }} />
            </>)} />)}
    </RecordList>}

    {people.data && <Pagination label="Paginação de pessoas" page={page} lastPage={people.data.meta.last_page}
      disabled={busy} onChange={(next) => { openForm(undefined); setPage(next) }} />}
  </section>
}

// Telefone e e-mail viram links (ligar / escrever). Sem e-mail, a pessoa não recebe avisos de escala.
function PersonContact({ person }: { person: Person }) {
  return <span className="ui-meta">
    {person.phone && <a href={phoneHref(person.phone)}><ActionIcon name="phone" size={14} /><span>{person.phone}</span></a>}
    {person.email
      ? <a href={'mailto:' + person.email}><ActionIcon name="mail" size={14} /><span>{person.email}</span></a>
      : <span className="ui-meta-muted">Sem e-mail para avisos</span>}
  </span>
}

function PersonForm({ person, pending, error, onSubmit, onCancel }: {
  person?: Person
  pending: boolean
  error: unknown
  onSubmit: (fields: PersonFields) => void
  onCancel: () => void
}) {
  // Cada formulário tem o próprio useForm; os valores iniciais vêm da pessoa em edição.
  const { register, handleSubmit } = useForm<PersonFields>({ defaultValues: person ? toPersonFields(person) : emptyPerson })
  const fieldError = (field: keyof PersonFields) => errorMessage(error, field)

  return <form className="ui-form-panel" onSubmit={handleSubmit(onSubmit)}
    onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}>
    <fieldset disabled={pending}>
      <legend>{person ? 'Editar pessoa' : 'Nova pessoa'}</legend>
      <div className="ui-form-grid">
        <TextField label="Nome" required maxLength={255} autoFocus autoComplete="off"
          error={fieldError('name')} {...register('name')} />
        <TextField label="Telefone (opcional)" type="tel" maxLength={50} autoComplete="off"
          error={fieldError('phone')} {...register('phone')} />
        <TextField label="E-mail (opcional)" type="email" maxLength={255} autoComplete="off"
          hint="Usado para avisar quando a pessoa for escalada." error={fieldError('email')} {...register('email')} />
      </div>
      {Boolean(error) && <p role="alert" className="ui-notice">{errorMessage(error)}</p>}
      <div className="ui-form-actions">
        <button className="ui-primary">{pending ? 'Salvando…' : person ? 'Salvar alterações' : 'Cadastrar pessoa'}</button>
        <button type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </fieldset>
  </form>
}
