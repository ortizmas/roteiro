import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ConfirmButton from '../../components/ConfirmButton'
import PageHeader from '../../components/PageHeader'
import { client, status } from '../auth/session'
import { errorMessage, organizationPath, write } from '../organizations/management'
import { saveProgramAsTemplate } from '../templates/api'
import ActionIcon from './ActionIcon'
import DuplicateProgramForm from './DuplicateProgramForm'
import ProgramForm from './ProgramForm'
import RecalculateTimesPanel from './RecalculateTimesPanel'
import RecurrencePanel from './RecurrencePanel'
import ShareMenu from './ShareMenu'
import SortableList from './SortableList'
import {
  itemStatuses, navigationFeedback, programListPath, programPath,
  type Item, type Program, type Section,
} from './program'

type Editor = { kind: 'program' | 'section' | 'item'; url: string; record?: Program | Section | Item; parentId?: number }

// Página própria de um programa: /o/:slug/programas/:programId.
// Quem usa coloca key={programId}; assim, ao ir para outro programa (ex.: a cópia recém-duplicada),
// o React monta o componente do zero e nenhum estado (editor aberto, aviso) "vaza" de um programa para outro.
export default function ProgramPage({ slug, programId, organizationName, canEdit, canDelete }: {
  slug: string; programId: number; organizationName: string; canEdit: boolean; canDelete: boolean
}) {
  const cache = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [editor, setEditor] = useState<Editor>()
  const [duplicating, setDuplicating] = useState(false)
  const [repeating, setRepeating] = useState(false)
  // Começa com o aviso que a tela anterior mandou no state da navegação, se houver.
  const [feedback, setFeedback] = useState(() => navigationFeedback(location.state))
  const base = organizationPath(slug)
  const programUrl = base + '/programs/' + programId
  const key = ['organizations', slug, 'programs']
  const listPath = programListPath(slug)

  const detail = useQuery({
    // Mesma chave usada antes; invalidar ['organizations', slug, 'programs'] atualiza lista e detalhe juntos.
    queryKey: [...key, 'detail', programId],
    queryFn: async ({ signal }) => (await client.get<{ data: Program }>(programUrl, { signal })).data.data,
    retry: false,
  })
  const refresh = () => cache.invalidateQueries({ queryKey: key })
  const change = useMutation({
    mutationFn: ({ method, path, payload }: { method: 'put' | 'delete'; path: string; payload?: object }) => write(method, path, payload),
    onSuccess: async (_, operation) => {
      if (operation.method === 'delete' && operation.path === programUrl) {
        // O programa não existe mais: tiramos o detalhe do cache (para não buscar de novo e receber 404)
        // e voltamos para a lista, levando o aviso junto.
        cache.removeQueries({ queryKey: [...key, 'detail', programId] })
        navigate(listPath, { state: { feedback: 'Programa excluído.' } })
        await cache.invalidateQueries({ queryKey: [...key, 'list'] })
        return
      }
      setFeedback(operation.method === 'delete' ? 'Registro excluído.' : 'Ordem salva.')
      await refresh()
    },
    onError: async () => { await refresh() },
  })
  const saveAsTemplate = useMutation({
    mutationFn: () => saveProgramAsTemplate(slug, programId),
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
    setFeedback('')
    change.mutate({ method: 'delete', path })
  }
  function actions(kind: Editor['kind'], path: string, record: Program | Section | Item) {
    const label = kind === 'program' ? 'programa' : kind === 'section' ? 'bloco' : 'item'
    return <>
      <button type="button" className="program-icon-button" aria-label={`Editar ${label}: ${record.title}`} title={`Editar ${label}`}
        disabled={change.isPending} onClick={() => { setDuplicating(false); setRepeating(false); setEditor({ kind, url: path, record }) }}><ActionIcon name="edit" /></button>
      {/* A confirmação aparece no lugar do botão (ConfirmButton), sem janela do navegador. */}
      {(kind !== 'program' || canDelete) && <ConfirmButton icon="delete" label={`Excluir ${label}: ${record.title}`}
        message={kind === 'item' ? 'Excluir o item e os subitens?' : `Excluir ${kind === 'program' ? 'o programa' : 'o bloco'} e tudo dentro dele?`}
        confirmLabel="Excluir" disabled={change.isPending} onConfirm={() => remove(path)} />}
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
  // A trilha leva de volta à lista; o título da página é o próprio programa.
  const breadcrumb = [
    { label: 'Instituições', to: '/painel' },
    { label: organizationName, to: listPath },
    { label: 'Programas', to: listPath },
  ]

  if (!program) {
    const notFound = detail.isError && [403, 404].includes(status(detail.error) ?? 0)
    return <>
      <PageHeader titleId="workspace-title" title="Programa" icon="programs" breadcrumb={breadcrumb} />
      <div className="workspace-surface">
        {detail.isPending && <p role="status">Carregando programa…</p>}
        {detail.isError && <>
          <p role="alert">{notFound ? 'Programa não encontrado nesta instituição.' : errorMessage(detail.error)}</p>
          {!notFound && <button type="button" onClick={() => void detail.refetch()}>Tentar novamente</button>}{' '}
          <Link to={listPath}>Voltar para a lista de programas</Link>
        </>}
      </div>
    </>
  }

  return <>
    <PageHeader titleId="workspace-title" title={program.title} icon="programs" breadcrumb={breadcrumb}
      description={program.date.split('-').reverse().join('/') + (program.start_time ? ' · ' + program.start_time : '')
        + (program.location ? ' · ' + program.location : '')}
      actions={<div className="program-detail-actions">
        {/* Qualquer membro pode apresentar (é só leitura). Um link de verdade: dá para abrir em outra aba ou janela. */}
        <Link to={programPath(slug, program.id) + '/apresentar'} className="program-icon-button program-present-link"
          aria-label={`Apresentar programa: ${program.title}`} title="Modo de apresentação"><ActionIcon name="present" /></Link>
        <ShareMenu key={program.id} program={program} programUrl={programUrl} canEdit={canEdit} onChanged={refresh} />
        {/* Uma ocorrência não tem repetição própria: o link para a origem fica no aviso abaixo do cabeçalho. */}
        {!program.series_program_id && <button type="button" className="program-icon-button" aria-expanded={repeating}
          aria-label={`Repetir programa: ${program.title}`} title="Repetir toda semana"
          onClick={() => { setEditor(undefined); setDuplicating(false); setRepeating(!repeating) }}><ActionIcon name="repeat" /></button>}
        {canEdit && <>
          <button type="button" className="program-icon-button" aria-label={`Duplicar programa: ${program.title}`} title="Duplicar programa"
            disabled={change.isPending} onClick={() => { setEditor(undefined); setRepeating(false); setDuplicating(true) }}><ActionIcon name="copy" /></button>
          <button type="button" className="program-icon-button" disabled={saveAsTemplate.isPending}
            aria-label={`Salvar como modelo: ${program.title}`} title={saveAsTemplate.isPending ? 'Salvando modelo…' : 'Salvar como modelo'}
            onClick={() => { setFeedback(''); saveAsTemplate.mutate() }}><ActionIcon name="template" /></button>
          {actions('program', programUrl, program)}
        </>}
      </div>} />
    <div className="workspace-surface" data-area="programas">
      <div className="program-inspector">
        {canEdit && editor && <ProgramForm key={editor.url + ':' + (editor.parentId ?? '')} {...editor}
          method={editor.record ? (editor.kind === 'program' ? 'put' : 'patch') : 'post'}
          peopleUrl={editor.kind === 'item' ? base + '/people' : undefined}
          songSlug={editor.kind === 'item' ? slug : undefined}
          label={(editor.record ? 'Editar ' : 'Cadastrar ') + (editor.kind === 'program' ? 'programa' : editor.kind === 'section' ? 'bloco' : editor.parentId ? 'subitem' : 'item')}
          onCancel={() => setEditor(undefined)} onSaved={async () => {
            setEditor(undefined)
            setFeedback(editor.kind === 'item' && !editor.record ? 'Itens cadastrados.' : 'Registro salvo.')
            await refresh()
          }} />}
        {canEdit && duplicating && <DuplicateProgramForm key={program.id} program={program} programUrl={programUrl}
          onCancel={() => setDuplicating(false)} onDuplicated={async (newId) => {
            // A cópia é outro programa, com outro id: ela ganha a própria URL.
            // Como o ProgramPage usa key={programId}, a página da cópia começa limpa.
            await refresh()
            navigate(programPath(slug, newId), { state: { feedback: 'Programa duplicado como rascunho.' } })
          }} />}
        {repeating && <RecurrencePanel key={program.id} program={program} programUrl={programUrl} slug={slug}
          canEdit={canEdit} onClose={() => setRepeating(false)} onGenerated={refresh} />}
        {program.series_program_id && <p className="program-series-note">
          <ActionIcon name="repeat" /> Este programa faz parte de uma repetição semanal.{' '}
          <Link to={programPath(slug, program.series_program_id)}>Ver programa de origem</Link>
        </p>}
        {change.isError && <p role="alert">{errorMessage(change.error)}</p>}
        {saveAsTemplate.isError && <p role="alert">{errorMessage(saveAsTemplate.error)}</p>}
        {feedback && <p role="status">{feedback}</p>}
        <section className="program-detail" aria-label="Blocos e itens do programa">
          {/* Barra de estrutura: ações que mexem nos blocos e itens ficam logo acima deles. */}
          {canEdit && <div className="program-structure-bar">
            <button type="button" onClick={() => setEditor({ kind: 'section', url: programUrl + '/sections' })}>
              <ActionIcon name="add" /> Adicionar bloco</button>
            <RecalculateTimesPanel key={'times-' + program.id} program={program} programUrl={programUrl} onChanged={refresh} />
          </div>}
          {program.sections.length === 0 && <div className="program-empty">
            <strong>Nenhum bloco ainda</strong>
            <p>{canEdit ? 'Use “Adicionar bloco” para montar a programação.' : 'Os blocos deste programa aparecerão aqui.'}</p>
          </div>}
          <SortableList rows={program.sections} enabled={canEdit && !change.isPending}
            onOrder={reorder(programUrl + '/sections/reorder')} render={(section, controls) => <>
              <div className="program-item-row"><h5>{section.title}</h5>
              {canEdit && <div className="program-row-actions">{controls}{actions('section', base + '/sections/' + section.id, section)}
                <button onClick={() => setEditor({ kind: 'item', url: base + '/sections/' + section.id + '/items' })}>Adicionar itens</button>
              </div>}</div>
              <SortableList rows={section.items} enabled={canEdit && !change.isPending}
                onOrder={reorder(base + '/sections/' + section.id + '/items/reorder')} render={(item, itemControls) => renderItem(item, section, itemControls)} />
            </>} />
        </section>
      </div>
    </div>
  </>
}
