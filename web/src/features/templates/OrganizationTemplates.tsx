import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import ConfirmButton from '../../components/ConfirmButton'
import EmptyState from '../../components/EmptyState'
import SectionHeader from '../../components/SectionHeader'
import { errorMessage } from '../organizations/management'
import ApplyTemplateForm from './ApplyTemplateForm'
import { deleteTemplate, getTemplate, listSuggestedTemplates, listTemplates } from './api'
import type { ProgramTemplate, SuggestedTemplate } from './template'

// Qual modelo está com o formulário "Criar programa" aberto (só um por vez).
// `id` é um texto simples, como "template-3" ou "suggested-culto-dominical", só para comparar.
type Applying = { id: string; source: { templateId: number } | { suggestedKey: string }; title: string }

export default function OrganizationTemplates({ slug, canManage, onProgramCreated }: {
  slug: string; canManage: boolean; onProgramCreated: (programId: number) => void
}) {
  const cache = useQueryClient()
  const [applying, setApplying] = useState<Applying>()
  const [feedback, setFeedback] = useState('')
  const key = ['organizations', slug, 'templates']
  const templates = useQuery({ queryKey: [...key, 'list'], queryFn: ({ signal }) => listTemplates(slug, signal), retry: false })
  const suggested = useQuery({ queryKey: [...key, 'suggested'], queryFn: ({ signal }) => listSuggestedTemplates(slug, signal), retry: false })
  const remove = useMutation({
    mutationFn: (id: number) => deleteTemplate(slug, id),
    onSuccess: async () => {
      setFeedback('Modelo excluído. Os programas já criados a partir dele continuam existindo.')
      // A lista em cache ficou desatualizada: invalidar faz o TanStack Query buscá-la de novo.
      await cache.invalidateQueries({ queryKey: key })
    },
  })

  function removeTemplate(template: ProgramTemplate) {
    setFeedback('')
    remove.mutate(template.id)
  }

  function applyForm(id: string) {
    if (applying?.id !== id) return null
    return <ApplyTemplateForm key={id} slug={slug} source={applying.source} defaultTitle={applying.title}
      onCancel={() => setApplying(undefined)}
      onApplied={async (programId) => {
        setApplying(undefined)
        // O programa novo aparece na lista de programas: invalidamos essa lista antes de abri-lo.
        await cache.invalidateQueries({ queryKey: ['organizations', slug, 'programs'] })
        onProgramCreated(programId)
      }} />
  }

  return <section className="template-list">
    {feedback && <p role="status">{feedback}</p>}
    {remove.isError && <p role="alert">{errorMessage(remove.error)}</p>}

    <SectionHeader title="Modelos da instituição" count={templates.data?.length} />
    {templates.isPending && <p role="status">Carregando modelos…</p>}
    {templates.isError && <p role="alert">{errorMessage(templates.error)}</p>}
    {templates.data?.length === 0 && <EmptyState icon="templates" title="Nenhum modelo salvo">
      {canManage
        ? 'Abra um programa em Programas e use “Salvar como modelo” para reaproveitar a estrutura.'
        : 'Os modelos da instituição aparecerão aqui.'}
    </EmptyState>}
    <ul>{templates.data?.map((template) => <li key={template.id}>
      <div className="program-item-row">
        <div>
          <strong>{template.title}</strong>
          <p className="template-meta">
            {template.sections_count} {template.sections_count === 1 ? 'bloco' : 'blocos'}
            {template.start_time && ' · início ' + template.start_time}
            {template.location && ' · ' + template.location}
          </p>
        </div>
        {canManage && <div className="program-row-actions">
          <button onClick={() => { setFeedback(''); setApplying({ id: 'template-' + template.id, source: { templateId: template.id }, title: template.title }) }}>Usar modelo</button>
          <ConfirmButton icon="delete" label={`Excluir o modelo “${template.title}”`}
            message="Programas criados a partir dele continuam existindo." confirmLabel="Excluir"
            disabled={remove.isPending} onConfirm={() => removeTemplate(template)} />
        </div>}
      </div>
      <TemplatePreview slug={slug} id={template.id} />
      {applyForm('template-' + template.id)}
    </li>)}</ul>

    <div className="ui-section">
      <SectionHeader title="Modelos sugeridos" count={suggested.data?.length} />
      <p className="ui-muted">Estruturas prontas para o tipo desta instituição.</p>
    </div>
    {suggested.isPending && <p role="status">Carregando sugestões…</p>}
    {suggested.isError && <p role="alert">{errorMessage(suggested.error)}</p>}
    {suggested.data?.length === 0 && <p>Não há sugestões para este tipo de instituição.</p>}
    <ul>{suggested.data?.map((suggestion) => <li key={suggestion.key}>
      <div className="program-item-row">
        <div>
          <strong>{suggestion.title}</strong>
          <p className="template-meta">{suggestion.description}</p>
        </div>
        {canManage && <div className="program-row-actions">
          <button onClick={() => { setFeedback(''); setApplying({ id: 'suggested-' + suggestion.key, source: { suggestedKey: suggestion.key }, title: suggestion.title }) }}>Usar modelo</button>
        </div>}
      </div>
      <SuggestedPreview suggestion={suggestion} />
      {applyForm('suggested-' + suggestion.key)}
    </li>)}</ul>
  </section>
}

// A estrutura do modelo só é buscada quando o usuário abre o <details> (enabled: open).
function TemplatePreview({ slug, id }: { slug: string; id: number }) {
  const [open, setOpen] = useState(false)
  const detail = useQuery({
    queryKey: ['organizations', slug, 'templates', 'detail', id],
    queryFn: ({ signal }) => getTemplate(slug, id, signal),
    enabled: open,
    retry: false,
  })

  return <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Ver estrutura</summary>
    {detail.isPending && open && <p role="status">Carregando estrutura…</p>}
    {detail.isError && <p role="alert">{errorMessage(detail.error)}</p>}
    {detail.data?.sections?.map((section) => <div key={section.id}>
      <strong>{section.title}</strong>
      <ul>{section.items.map((item) => <li key={item.id}>
        {item.title}{item.duration_minutes && ` (${item.duration_minutes} min)`}
        {item.subitems && item.subitems.length > 0 && <ul>{item.subitems.map((subitem) => <li key={subitem.id}>{subitem.title}</li>)}</ul>}
      </li>)}</ul>
    </div>)}
  </details>
}

// Sugestões já chegam com a estrutura completa, então basta exibi-la.
function SuggestedPreview({ suggestion }: { suggestion: SuggestedTemplate }) {
  return <details>
    <summary>Ver estrutura</summary>
    {suggestion.sections.map((section) => <div key={section.title}>
      <strong>{section.title}</strong>
      <ul>{section.items.map((item) => <li key={item.title}>
        {item.title}{item.duration_minutes && ` (${item.duration_minutes} min)`}
        {item.subitems && <ul>{item.subitems.map((subitem) => <li key={subitem}>{subitem}</li>)}</ul>}
      </li>)}</ul>
    </div>)}
  </details>
}
