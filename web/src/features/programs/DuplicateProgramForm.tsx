import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '../organizations/management'
import { duplicateProgram } from './api'
import type { Program } from './program'

// Formulário curto para duplicar um programa: o usuário escolhe título, data
// e se os responsáveis vão junto. Blocos, itens e subitens são sempre copiados.
export default function DuplicateProgramForm({ program, programUrl, onDuplicated, onCancel }: {
  program: Program; programUrl: string
  onDuplicated: (newId: number) => Promise<void>; onCancel: () => void
}) {
  // Aqui os campos são controlados (useState) porque são poucos e queremos valores iniciais prontos.
  const [title, setTitle] = useState(program.title + ' (cópia)')
  const [date, setDate] = useState(program.date)
  const [copyPeople, setCopyPeople] = useState(false)
  const duplicate = useMutation({
    mutationFn: () => duplicateProgram(programUrl, { title, date, copy_people: copyPeople }),
    onSuccess: (copy) => onDuplicated(copy.id),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    duplicate.mutate()
  }

  return <form onSubmit={submit}>
    <fieldset disabled={duplicate.isPending}>
      <legend>Duplicar programa</legend>
      <div>
        <label>Título <input value={title} required maxLength={255} autoFocus onChange={(e) => setTitle(e.target.value)} /></label>
        {errorMessage(duplicate.error, 'title') && <p role="alert">{errorMessage(duplicate.error, 'title')}</p>}
      </div>
      <div>
        <label>Data <input type="date" value={date} required onChange={(e) => setDate(e.target.value)} /></label>
        {errorMessage(duplicate.error, 'date') && <p role="alert">{errorMessage(duplicate.error, 'date')}</p>}
      </div>
      <label>
        <input type="checkbox" checked={copyPeople} onChange={(e) => setCopyPeople(e.target.checked)} />{' '}
        Copiar responsáveis dos itens
      </label>
      <p>A cópia é criada como rascunho, com os mesmos blocos, itens e subitens.</p>
    </fieldset>
    <div className="member-role-actions program-form-actions">
      <button disabled={duplicate.isPending}>{duplicate.isPending ? 'Duplicando…' : 'Duplicar'}</button>
      <button type="button" disabled={duplicate.isPending} onClick={onCancel}>Cancelar</button>
    </div>
    {duplicate.isError && <p role="alert">{errorMessage(duplicate.error)}</p>}
  </form>
}
