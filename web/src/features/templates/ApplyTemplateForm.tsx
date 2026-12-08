import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '../organizations/management'
import { applyTemplate } from './api'

// Formulário curto para gerar um programa a partir de um modelo:
// o usuário só informa título e data; blocos, itens e subitens vêm do modelo.
export default function ApplyTemplateForm({ slug, source, defaultTitle, onApplied, onCancel }: {
  slug: string
  source: { templateId: number } | { suggestedKey: string }
  defaultTitle: string
  onApplied: (programId: number) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(defaultTitle)
  const [date, setDate] = useState('')
  const apply = useMutation({
    mutationFn: () => applyTemplate(slug, source, { title, date }),
    onSuccess: (program) => onApplied(program.id),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    apply.mutate()
  }

  return <form onSubmit={submit}>
    <fieldset disabled={apply.isPending}>
      <legend>Criar programa a partir de “{defaultTitle}”</legend>
      <div>
        <label>Título <input value={title} required maxLength={255} autoFocus onChange={(e) => setTitle(e.target.value)} /></label>
        {errorMessage(apply.error, 'title') && <p role="alert">{errorMessage(apply.error, 'title')}</p>}
      </div>
      <div>
        <label>Data <input type="date" value={date} required onChange={(e) => setDate(e.target.value)} /></label>
        {errorMessage(apply.error, 'date') && <p role="alert">{errorMessage(apply.error, 'date')}</p>}
      </div>
      <p>O programa é criado como rascunho e pode ser editado sem alterar o modelo.</p>
    </fieldset>
    <div className="member-role-actions program-form-actions">
      <button disabled={apply.isPending}>{apply.isPending ? 'Criando…' : 'Criar programa'}</button>
      <button type="button" disabled={apply.isPending} onClick={onCancel}>Cancelar</button>
    </div>
    {apply.isError && <p role="alert">{errorMessage(apply.error)}</p>}
  </form>
}
