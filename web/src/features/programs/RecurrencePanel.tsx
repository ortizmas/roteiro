import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import ConfirmButton from '../../components/ConfirmButton'
import { errorMessage } from '../organizations/management'
import { deleteRecurrence, generateOccurrences, getRecurrence, saveRecurrence } from './api'
import {
  formatDate, programPath, programStatuses, weekdayName,
  type Program, type Recurrence,
} from './program'

// Soma meses a uma data "AAAA-MM-DD" e devolve no mesmo formato.
// Usada só para sugerir a data final e para o limite do campo (a API confere de novo).
function addMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number)
  const result = new Date(year, month - 1 + months, day)
  return [result.getFullYear(), String(result.getMonth() + 1).padStart(2, '0'), String(result.getDate()).padStart(2, '0')].join('-')
}

// Painel "Repetir toda semana" do programa (EXT-02).
// Este componente só busca a regra; o formulário e a lista de ocorrências ficam nos componentes abaixo.
export default function RecurrencePanel({ program, programUrl, slug, canEdit, onClose, onGenerated }: {
  program: Program; programUrl: string; slug: string; canEdit: boolean
  onClose: () => void; onGenerated: () => Promise<unknown>
}) {
  // A chave fica dentro de ['organizations', slug, 'programs']: quando a página invalida os programas,
  // a regra também é buscada de novo.
  const key = ['organizations', slug, 'programs', 'recurrence', program.id]
  const recurrence = useQuery({ queryKey: key, queryFn: ({ signal }) => getRecurrence(programUrl, signal) })

  return <section className="recurrence-panel" aria-labelledby="recurrence-title">
    <h3 id="recurrence-title">Repetir toda semana</h3>
    {recurrence.isPending && <p role="status">Carregando repetição…</p>}
    {recurrence.isError && <p role="alert">{errorMessage(recurrence.error)}</p>}
    {recurrence.isSuccess && (canEdit
      // O formulário só aparece depois que a regra chegou, então o useState dele já começa com os valores salvos.
      ? <RecurrenceForm program={program} programUrl={programUrl}
        queryKey={key} rule={recurrence.data} onClose={onClose} onGenerated={onGenerated} />
      : <p>{recurrence.data
        ? `Repete a cada ${recurrence.data.interval_weeks} semana(s), até ${formatDate(recurrence.data.ends_on)}.`
        : 'Este programa não se repete.'}</p>)}
    {recurrence.data && <Occurrences slug={slug} rule={recurrence.data} />}
  </section>
}

function RecurrenceForm({ program, programUrl, queryKey, rule, onClose, onGenerated }: {
  program: Program; programUrl: string; queryKey: unknown[]; rule: Recurrence | null
  onClose: () => void; onGenerated: () => Promise<unknown>
}) {
  const cache = useQueryClient()
  // Campos controlados com useState, como no formulário de duplicar: são poucos e começam preenchidos.
  const [intervalWeeks, setIntervalWeeks] = useState(rule?.interval_weeks ?? 1)
  const [endsOn, setEndsOn] = useState(rule?.ends_on ?? addMonths(program.date, 3))
  const [copyPeople, setCopyPeople] = useState(rule?.copy_people ?? false)
  const [feedback, setFeedback] = useState('')

  // A resposta das mutations já traz a regra atualizada: gravamos direto no cache com setQueryData,
  // sem precisar de uma nova requisição GET.
  const save = useMutation({
    mutationFn: () => saveRecurrence(programUrl, { interval_weeks: intervalWeeks, ends_on: endsOn, copy_people: copyPeople }),
    onSuccess: (saved) => {
      cache.setQueryData(queryKey, saved)
      setFeedback('Repetição salva.')
    },
  })
  const generate = useMutation({
    mutationFn: () => generateOccurrences(programUrl),
    onSuccess: async ({ recurrence, created }) => {
      cache.setQueryData(queryKey, recurrence)
      setFeedback(created > 0
        ? `${created} ${created === 1 ? 'programa criado' : 'programas criados'} como rascunho.`
        : 'Nenhum programa novo: todas as datas já tinham sido geradas.')
      // Os programas novos precisam aparecer na lista da instituição.
      await onGenerated()
    },
  })
  const stop = useMutation({
    mutationFn: () => deleteRecurrence(programUrl),
    onSuccess: () => {
      cache.setQueryData(queryKey, null)
      onClose()
    },
  })
  const busy = save.isPending || generate.isPending || stop.isPending

  // "Sujo" = a pessoa mudou algo e ainda não salvou. Gerar usa a regra salva, então pedimos para salvar antes.
  const dirty = !rule || rule.interval_weeks !== intervalWeeks || rule.ends_on !== endsOn || rule.copy_people !== copyPeople
  const pending = rule?.pending_dates ?? []

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback('')
    save.mutate()
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <p>Cria cópias deste programa no mesmo dia da semana ({weekdayName(program.date)}), depois de {formatDate(program.date)}.
        Cada cópia é um rascunho com os mesmos blocos, itens e subitens.</p>
      <div>
        <label>Repetir a cada{' '}
          <select value={intervalWeeks} onChange={(e) => setIntervalWeeks(Number(e.target.value))}>
            <option value={1}>1 semana</option>
            <option value={2}>2 semanas</option>
            <option value={3}>3 semanas</option>
            <option value={4}>4 semanas</option>
          </select>
        </label>
        {errorMessage(save.error, 'interval_weeks') && <p role="alert">{errorMessage(save.error, 'interval_weeks')}</p>}
      </div>
      <div>
        <label>Até <input type="date" value={endsOn} required min={program.date} max={addMonths(program.date, 12)}
          onChange={(e) => setEndsOn(e.target.value)} /></label>
        {errorMessage(save.error, 'ends_on') && <p role="alert">{errorMessage(save.error, 'ends_on')}</p>}
      </div>
      <label className="recurrence-check">
        <input type="checkbox" checked={copyPeople} onChange={(e) => setCopyPeople(e.target.checked)} />{' '}
        Copiar responsáveis dos itens
      </label>
    </fieldset>

    {rule && !dirty && <p className="program-structure-hint">{pending.length === 0
      ? 'Todas as datas até ' + formatDate(rule.ends_on) + ' já têm programa.'
      : 'Datas a gerar: ' + pending.slice(0, 6).map((date) => formatDate(date).slice(0, 5)).join(', ')
        + (pending.length > 6 ? ` e mais ${pending.length - 6}` : '') + '.'}</p>}
    {rule && dirty && <p className="program-structure-hint">Salve a repetição para ver as datas e gerar os programas.</p>}

    <div className="member-role-actions program-form-actions">
      <button disabled={busy || !dirty}>{save.isPending ? 'Salvando…' : 'Salvar repetição'}</button>
      {rule && <button type="button" disabled={busy || dirty || pending.length === 0}
        onClick={() => { setFeedback(''); generate.mutate() }}>
        {generate.isPending ? 'Gerando…' : `Gerar ${pending.length} ${pending.length === 1 ? 'programa' : 'programas'}`}
      </button>}
      {rule && <ConfirmButton label="Encerrar repetição" message="Os programas já gerados continuam existindo."
        confirmLabel="Encerrar" disabled={busy} onConfirm={() => stop.mutate()}>
        {stop.isPending ? 'Encerrando…' : 'Encerrar repetição'}
      </ConfirmButton>}
      <button type="button" disabled={busy} onClick={onClose}>Fechar</button>
    </div>

    {/* O campo "program" aparece quando este programa já é uma ocorrência de outra série. */}
    {save.isError && !errorMessage(save.error, 'interval_weeks') && !errorMessage(save.error, 'ends_on') &&
      <p role="alert">{errorMessage(save.error, 'program') ?? errorMessage(save.error)}</p>}
    {generate.isError && <p role="alert">{errorMessage(generate.error)}</p>}
    {stop.isError && <p role="alert">{errorMessage(stop.error)}</p>}
    {feedback && <p role="status">{feedback}</p>}
  </form>
}

// Lista dos programas já gerados pela repetição, cada um com link para a própria página.
function Occurrences({ slug, rule }: { slug: string; rule: Recurrence }) {
  if (rule.occurrences.length === 0) return <p className="program-structure-hint">Nenhum programa gerado ainda.</p>

  return <div className="recurrence-occurrences">
    <h4>Programas gerados ({rule.occurrences.length})</h4>
    <ul>
      {rule.occurrences.map((occurrence) => <li key={occurrence.id}>
        <Link to={programPath(slug, occurrence.id)}>{formatDate(occurrence.date)} · {occurrence.title}</Link>{' '}
        <span className="ui-badge" data-tone={occurrence.status === 'published' ? 'success' : 'neutral'}>
          {programStatuses[occurrence.status as keyof typeof programStatuses]}
        </span>
      </li>)}
    </ul>
  </div>
}
