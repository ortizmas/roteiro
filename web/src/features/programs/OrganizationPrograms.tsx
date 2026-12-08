import type { ReactNode } from 'react'
import ActionIcon from './ActionIcon'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { client } from '../auth/session'
import { errorMessage, organizationPath, write } from '../organizations/management'
import { saveProgramAsTemplate } from '../templates/api'
import DuplicateProgramForm from './DuplicateProgramForm'
import ProgramForm from './ProgramForm'
import RecalculateTimesPanel from './RecalculateTimesPanel'
import ShareMenu from './ShareMenu'
import { itemStatuses, programStatuses, type Item, type Program, type Section } from './program'
import SortableList from './SortableList'

type Editor = { kind: 'program' | 'section' | 'item'; url: string; record?: Program | Section | Item; parentId?: number }

export default function OrganizationPrograms({ slug, canEdit, canDelete, initialProgramId }: {
  slug: string; canEdit: boolean; canDelete: boolean
  // Programa aberto ao entrar na tela (ex.: o que acabou de ser criado a partir de um modelo).
  initialProgramId?: number
}) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [id, setId] = useState<number | undefined>(initialProgramId)
  const [editor, setEditor] = useState<Editor>()
  const [duplicating, setDuplicating] = useState(false)
  const [feedback, setFeedback] = useState('')
  const base = organizationPath(slug)
  const url = base + '/programs'
  const key = ['organizations', slug, 'programs']
  const list = useQuery({
    queryKey: [...key, 'list', page, date, status],
    queryFn: async ({ signal }) => (await client.get<{ data: Program[]; meta: { last_page: number } }>(url, {
      signal, params: { page, date: date || undefined, status: status || undefined },
    })).data,
    retry: false,
  })
  const detail = useQuery({
    queryKey: [...key, 'detail', id],
    enabled: id !== undefined,
    queryFn: async ({ signal }) => (await client.get<{ data: Program }>(url + '/' + id, { signal })).data.data,
    retry: false,
  })
  const refresh = () => cache.invalidateQueries({ queryKey: key })
  const change = useMutation({
    mutationFn: ({ method, path, payload }: { method: 'put' | 'delete'; path: string; payload?: object }) => write(method, path, payload),
    onSuccess: async (_, operation) => {
      if (operation.method === 'delete' && operation.path === url + '/' + id) {
        setId(undefined)
        setEditor(undefined)
        if (list.data?.data.length === 1) setPage(Math.max(1, page - 1))
      }
      setFeedback(operation.method === 'delete' ? 'Registro excluído.' : 'Ordem salva.')
      await refresh()
    },
    onError: async () => { await refresh() },
  })
  const saveAsTemplate = useMutation({
    mutationFn: (programId: number) => saveProgramAsTemplate(slug, programId),
    onSuccess: async (template) => {
      setFeedback(`Modelo “${template.title}” salvo. Ele aparece em Modelos.`)
      // A lista de modelos em cache ficou desatualizada; invalidar força uma nova busca.
      await cache.invalidateQueries({ queryKey: ['organizations', slug, 'templates'] })
    },
  })
  const reorder = (path: string, parent_id?: number) => (ids: number[], expected_ids: number[]) => {
    setFeedback('')
    change.mutate({ method: 'put', path, payload: { ids, expected_ids, parent_id } })
  }
  function remove(path: string) {
    if (window.confirm('Confirma a exclusão deste registro e dos registros dependentes?')) {
      setFeedback('')
      change.mutate({ method: 'delete', path })
    }
  }
  function actions(kind: Editor['kind'], path: string, record: Program | Section | Item) {
    const label = kind === 'program' ? 'programa' : kind === 'section' ? 'bloco' : 'item'
    return <>
      <button type="button" className="program-icon-button" aria-label={`Editar ${label}: ${record.title}`} title={`Editar ${label}`}
        disabled={change.isPending} onClick={() => { setDuplicating(false); setEditor({ kind, url: path, record }) }}><ActionIcon name="edit" /></button>
      {(kind !== 'program' || canDelete) && <button type="button" className="program-icon-button program-delete"
        aria-label={`Excluir ${label}: ${record.title}`} title={`Excluir ${label}`}
        disabled={change.isPending} onClick={() => remove(path)}><ActionIcon name="delete" /></button>}
    </>
  }
  function renderItem(item: Item, section: Section, controls: ReactNode) {
    const itemsUrl = base + '/sections/' + section.id + '/items'
    return <>
      <div className="program-item-row">
        <div className="program-item-summary">
          {item.start_time && <time>{item.start_time}</time>}
          <strong>{item.title}</strong>
          <span className="ui-badge" data-tone={item.status === 'confirmed' ? 'success' : 'neutral'}>
            {itemStatuses[item.status as keyof typeof itemStatuses]}
          </span>
          {item.duration_minutes && <span>{item.duration_minutes} min</span>}
          {item.people.length > 0 && <span>{item.people.map((person) => person.name).join(', ')}</span>}
          {/* Observações ficam na mesma linha; o texto abre flutuando para não empurrar a linha */}
          {item.notes && <details className="program-item-notes"><summary>Observações</summary><p>{item.notes}</p></details>}
        </div>
        {canEdit && <div className="program-row-actions">
          {controls}
          {actions('item', base + '/items/' + item.id, item)}
          {item.subitems && <button type="button" className="program-icon-button" title="Adicionar subitem"
            aria-label={`Adicionar subitem: ${item.title}`} disabled={change.isPending}
            onClick={() => setEditor({ kind: 'item', url: itemsUrl, parentId: item.id })}><ActionIcon name="add" /></button>}
        </div>}
      </div>
      {item.subitems && item.subitems.length > 0 && <SortableList rows={item.subitems} enabled={canEdit && !change.isPending}
        onOrder={reorder(itemsUrl + '/reorder', item.id)} render={(child, childControls) => renderItem(child, section, childControls)} />}
    </>
  }
  const program = detail.data
  return <section className="program-workbench">
    <h3>Programas</h3>
    <div className="program-toolbar">
    <label>Filtrar por data <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} /></label>{' '}
    <label>Filtrar por status <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
      <option value="">Todos</option>
      {Object.entries(programStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>{' '}
    {canEdit && <button className="workspace-primary" onClick={() => setEditor({ kind: 'program', url })}>Novo programa</button>}
    </div>
    <div className="program-index">
    {list.isPending && <p role="status">Carregando programas…</p>}
    {list.isError && <p role="alert">{errorMessage(list.error)}</p>}
    {list.data && <>
      {list.data.data.length === 0 && <div className="program-empty">
        <strong>{date || status ? 'Nenhum programa corresponde aos filtros' : 'Nenhum programa cadastrado'}</strong>
        {date || status
          ? <button onClick={() => { setDate(''); setStatus(''); setPage(1) }}>Limpar filtros</button>
          : <p>{canEdit ? 'Crie um programa para começar a organizar a programação.' : 'Os programas da instituição aparecerão aqui.'}</p>}
      </div>}
      {list.data.data.length > 0 && <div className="program-index-head" aria-hidden="true">
        <span>Programa</span><span>Data e status</span>
      </div>}
      <ul>{list.data.data.map((row) => <li key={row.id}>
        <button aria-pressed={id === row.id} onClick={() => { setId(row.id); setEditor(undefined); setDuplicating(false); setFeedback(''); change.reset() }}>
          <strong>{row.title}</strong>
          <span className="program-row-meta">
            <time dateTime={row.date}>{row.date.split('-').reverse().join('/')}</time>
            <span className="program-status" data-published={row.status === 'published'}>{programStatuses[row.status as keyof typeof programStatuses]}</span>
          </span>
        </button>
      </li>)}</ul>
      {list.data.meta.last_page > 1 && <nav aria-label="Paginação de programas">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
        {' '}Página {page} de {list.data.meta.last_page}{' '}
        <button disabled={page >= list.data.meta.last_page} onClick={() => setPage(page + 1)}>Próxima</button>
      </nav>}
    </>}
    </div>
    <div className="program-inspector">
    {canEdit && editor && <ProgramForm key={editor.url + ':' + (editor.parentId ?? '')} {...editor}
      method={editor.record ? (editor.kind === 'program' ? 'put' : 'patch') : 'post'}
      peopleUrl={editor.kind === 'item' ? base + '/people' : undefined}
      label={(editor.record ? 'Editar ' : 'Cadastrar ') + (editor.kind === 'program' ? 'programa' : editor.kind === 'section' ? 'bloco' : editor.parentId ? 'subitem' : 'item')}
      onCancel={() => setEditor(undefined)} onSaved={async (savedId) => {
        if (editor.kind === 'program') setId(savedId)
        setEditor(undefined)
        setFeedback(editor.kind === 'item' && !editor.record ? 'Itens cadastrados.' : 'Registro salvo.')
        await refresh()
      }} />}
    {change.isError && <p role="alert">{errorMessage(change.error)}</p>}
    {saveAsTemplate.isError && <p role="alert">{errorMessage(saveAsTemplate.error)}</p>}
    {feedback && <p role="status">{feedback}</p>}
    {id !== undefined && detail.isPending && <p role="status">Carregando programa…</p>}
    {detail.isError && <p role="alert">{errorMessage(detail.error)}</p>}
    {program && !detail.isError && <section className="program-detail">
      {/* Cabeçalho: título à esquerda e uma barra compacta de ações à direita (quebra de linha no celular). */}
      <header className="program-detail-head">
        <div>
          <h4>{program.title}</h4>
          <p>{program.date.split('-').reverse().join('/')}{program.start_time && ' · ' + program.start_time}{program.location && ' · ' + program.location}</p>
        </div>
        <div className="program-detail-actions">
          <ShareMenu key={program.id} program={program} programUrl={url + '/' + program.id} canEdit={canEdit} onChanged={refresh} />
          {canEdit && <>
            <button type="button" className="program-icon-button" aria-label={`Duplicar programa: ${program.title}`} title="Duplicar programa"
              disabled={change.isPending} onClick={() => { setEditor(undefined); setDuplicating(true) }}><ActionIcon name="copy" /></button>
            <button type="button" className="program-icon-button" disabled={saveAsTemplate.isPending}
              aria-label={`Salvar como modelo: ${program.title}`} title={saveAsTemplate.isPending ? 'Salvando modelo…' : 'Salvar como modelo'}
              onClick={() => { setFeedback(''); saveAsTemplate.mutate(program.id) }}><ActionIcon name="template" /></button>
            {actions('program', url + '/' + program.id, program)}
          </>}
        </div>
      </header>
      {/* Barra de estrutura: ações que mexem nos blocos e itens ficam logo acima deles. */}
      {canEdit && <div className="program-structure-bar">
        <button type="button" onClick={() => setEditor({ kind: 'section', url: url + '/' + program.id + '/sections' })}>
          <ActionIcon name="add" /> Adicionar bloco</button>
        <RecalculateTimesPanel key={'times-' + program.id} program={program} programUrl={url + '/' + program.id} onChanged={refresh} />
      </div>}
      {canEdit && duplicating && <DuplicateProgramForm key={program.id} program={program} programUrl={url + '/' + program.id}
        onCancel={() => setDuplicating(false)} onDuplicated={async (newId) => {
          // Abre a cópia e recarrega a lista: a cópia é um programa novo, com outro id.
          setDuplicating(false)
          setId(newId)
          setFeedback('Programa duplicado como rascunho.')
          await refresh()
        }} />}
      <SortableList rows={program.sections} enabled={canEdit && !change.isPending}
        onOrder={reorder(url + '/' + program.id + '/sections/reorder')} render={(section, controls) => <>
          <div className="program-item-row"><h5>{section.title}</h5>
          {canEdit && <div className="program-row-actions">{controls}{actions('section', base + '/sections/' + section.id, section)}
            <button onClick={() => setEditor({ kind: 'item', url: base + '/sections/' + section.id + '/items' })}>Adicionar itens</button>
          </div>}</div>
          <SortableList rows={section.items} enabled={canEdit && !change.isPending}
            onOrder={reorder(base + '/sections/' + section.id + '/items/reorder')} render={(item, itemControls) => renderItem(item, section, itemControls)} />
        </>} />
    </section>}
    </div>
  </section>
}
