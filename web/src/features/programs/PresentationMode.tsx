import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { session, status } from '../auth/session'
import { errorMessage, organizationPath } from '../organizations/management'
import { getPresentation } from './api'
import {
  OPENING, canGoBack, canGoForward, elapsedSeconds, formatClock, move, secondsUntilStart,
  startTimer, stepClock, stepSchedule, togglePause, type PresentationStep, type Timer,
} from './presentation'
import { formatDate, itemStatuses, programPath } from './program'
import './presentation.css'

// Rota /o/:slug/programas/:programId/apresentar. Ocupa a tela inteira por cima do painel.
// Teclado: → ou PageDown avança, ← ou PageUp volta, espaço pausa o cronômetro, Esc sai.
export default function PresentationMode() {
  const { slug = '', programId } = useParams()
  const id = Number(programId)
  if (!id) return <Navigate to={'/o/' + encodeURIComponent(slug)} replace />
  // key: ao trocar de programa, o componente recomeça do zero (posição e cronômetro).
  return <Presenter key={slug + ':' + id} slug={slug} programId={id} />
}

function Presenter({ slug, programId }: { slug: string; programId: number }) {
  const cache = useQueryClient()
  const navigate = useNavigate()
  const programUrl = organizationPath(slug) + '/programs/' + programId
  const backPath = programPath(slug, programId)
  const presentation = useQuery({
    queryKey: ['organizations', slug, 'programs', 'presentation', programId],
    queryFn: ({ signal }) => getPresentation(programUrl, signal),
    retry: false,
  })
  const [position, setPosition] = useState(OPENING)
  const [timer, setTimer] = useState<Timer>(() => startTimer(Date.now()))
  // "now" muda a cada segundo só para redesenhar o relógio; o tempo em si vem do Timer.
  const [now, setNow] = useState(() => Date.now())
  const root = useRef<HTMLDivElement>(null)
  const total = presentation.data?.steps.length ?? 0

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(interval)
  }, [])

  // Sessão expirada: pedimos ao painel para conferir a sessão de novo; ele leva ao login.
  useEffect(() => {
    if (presentation.isError && status(presentation.error) === 401) void cache.invalidateQueries(session)
  }, [cache, presentation.isError, presentation.error])

  // Cada transição reinicia o cronômetro da etapa.
  const go = useCallback((delta: number) => {
    const next = move(position, delta, total)
    if (next === position) return
    setPosition(next)
    setTimer(startTimer(Date.now()))
  }, [position, total])

  const exit = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    navigate(backPath)
  }, [backPath, navigate])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Não roubamos as teclas de quem está num botão ou campo (Enter e espaço ativam o botão focado).
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select')) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); go(1) }
      else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); go(-1) }
      else if (event.key === ' ' && !target?.closest('button, a')) { event.preventDefault(); setTimer((value) => togglePause(value, Date.now())) }
      else if (event.key === 'Escape' && !document.fullscreenElement) exit()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [exit, go])

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void root.current?.requestFullscreen?.()
  }

  if (!presentation.data) {
    const code = presentation.isError ? status(presentation.error) : undefined
    return <div className="presentation" ref={root}>
      <div className="presentation-message">
        {presentation.isPending && <p role="status">Carregando apresentação…</p>}
        {presentation.isError && <>
          <p role="alert">{code === 403 || code === 404 ? 'Programa não encontrado nesta instituição.'
            : code === 401 ? 'Sua sessão expirou. Entre novamente.' : errorMessage(presentation.error)}</p>
          {code !== 401 && code !== 403 && code !== 404 && <button type="button" onClick={() => void presentation.refetch()}>Tentar novamente</button>}{' '}
          <Link to={backPath}>Voltar ao programa</Link>
        </>}
      </div>
    </div>
  }

  const { program, steps, starts_at } = presentation.data
  const step = position >= 0 && position < total ? steps[position] : undefined
  const upcoming = position + 1 < total ? steps[position + 1] : undefined
  const paused = timer.pausedAt !== null

  return <div className="presentation" ref={root} role="region" aria-label={'Apresentação: ' + program.title}>
    <header className="presentation-bar">
      <div>
        <strong>{program.title}</strong>
        <span>{formatDate(program.date)}{program.start_time ? ' · ' + program.start_time : ''}{program.location ? ' · ' + program.location : ''}</span>
      </div>
      <div className="presentation-bar-actions">
        {step && <span aria-live="polite">Item {position + 1} de {total}</span>}
        <button type="button" onClick={toggleFullscreen}>Tela cheia</button>
        <button type="button" onClick={exit}>Sair</button>
      </div>
    </header>

    <main className="presentation-stage">
      {position === OPENING && <Opening title={program.title} total={total} startsAt={starts_at} now={now} />}
      {step && <StepView step={step} elapsed={elapsedSeconds(timer, now)} paused={paused} />}
      {position === total && total > 0 && <div className="presentation-center">
        <p className="presentation-eyebrow">Fim do programa</p>
        <h1>{program.title}</h1>
        <p>Todos os {total} itens foram apresentados.</p>
      </div>}
    </main>

    <footer className="presentation-controls">
      <button type="button" onClick={() => go(-1)} disabled={!canGoBack(position)}>← Anterior</button>
      {step && <button type="button" onClick={() => setTimer((value) => togglePause(value, Date.now()))} aria-pressed={paused}>
        {paused ? 'Continuar' : 'Pausar'}</button>}
      <p className="presentation-next">
        {position === OPENING && steps[0] && <>Primeiro: <strong>{steps[0].title}</strong></>}
        {step && (upcoming ? <>A seguir: <strong>{upcoming.title}</strong>{upcoming.start_time && ' · ' + upcoming.start_time}</> : 'Último item')}
      </p>
      <button type="button" className="presentation-primary" onClick={() => go(1)} disabled={!canGoForward(position, total)}>
        {position === OPENING ? 'Começar' : position === total - 1 ? 'Encerrar' : 'Próximo'} →</button>
    </footer>
  </div>
}

function Opening({ title, total, startsAt, now }: { title: string; total: number; startsAt: string | null; now: number }) {
  const until = secondsUntilStart(startsAt, now)
  return <div className="presentation-center">
    <p className="presentation-eyebrow">Modo de apresentação</p>
    <h1>{title}</h1>
    {total === 0 ? <p>Este programa ainda não tem itens para apresentar.</p> : <>
      {until !== null && <p className="presentation-countdown" role="timer" aria-label="Tempo até o início">
        <small>Começa em</small>{formatClock(until)}</p>}
      <p>{total} {total === 1 ? 'item' : 'itens'}. Use “Começar” ou a seta → do teclado.</p>
    </>}
  </div>
}

function StepView({ step, elapsed, paused }: { step: PresentationStep; elapsed: number; paused: boolean }) {
  const clock = stepClock(step.countdown_seconds, elapsed)
  const overtime = clock.mode === 'countdown' && clock.overtime
  const schedule = stepSchedule(step)
  return <article className="presentation-step">
    <p className="presentation-eyebrow">{step.section.title}</p>
    <h1>{step.title}</h1>
    <p className="presentation-meta">
      {schedule || 'Sem horário nem duração definidos'}
      {step.status === 'pending' && <span className="ui-badge" data-tone="neutral">{itemStatuses.pending}</span>}
    </p>
    {step.people.length > 0 && <p className="presentation-people">{step.people.map((person) => person.name).join(', ')}</p>}

    {/* role="timer" é a forma acessível de marcar um relógio que muda sozinho (leitores de tela não o anunciam a cada segundo). */}
    <p className="presentation-countdown" role="timer" data-overtime={overtime || undefined} data-paused={paused || undefined}
      aria-label={clock.mode === 'countdown' ? (overtime ? 'Tempo excedido' : 'Tempo restante') : 'Tempo decorrido'}>
      <small>{clock.mode === 'countdown' ? (overtime ? 'Tempo excedido' : 'Tempo restante') : 'Sem duração · tempo decorrido'}
        {paused && ' (pausado)'}</small>
      {overtime && '+'}{formatClock(clock.seconds)}
    </p>

    {step.subitems.length > 0 && <ol className="presentation-subitems">
      {step.subitems.map((child) => <li key={child.id}>
        <strong>{child.title}</strong>
        {stepSchedule({ ...child, end_time: null }) && <span>{stepSchedule({ ...child, end_time: null })}</span>}
        {child.people.length > 0 && <span>{child.people.map((person) => person.name).join(', ')}</span>}
      </li>)}
    </ol>}
    {step.notes && <p className="presentation-notes">{step.notes}</p>}
  </article>
}
