// Modo de apresentação (EXT-03): tipos da resposta da API e as regras puras da tela
// (transições entre etapas e contagem regressiva). Ficam fora do componente para poderem ser testadas sem navegador.

export type PresentationPerson = { id: number; name: string }
export type PresentationSubitem = {
  id: number; title: string; start_time: string | null; duration_minutes: number | null
  notes: string | null; people: PresentationPerson[]
}
// Cada etapa é um item de primeiro nível, na ordem salva. Subitens aparecem dentro da etapa do item pai.
export type PresentationStep = {
  index: number; item_id: number; section: { id: number; title: string }; title: string
  start_time: string | null; duration_minutes: number | null
  // Só vem preenchido quando o item tem horário E duração.
  end_time: string | null
  // null quando o item não tem duração: a tela mostra o tempo decorrido em vez da contagem regressiva.
  countdown_seconds: number | null
  status: string; notes: string | null; people: PresentationPerson[]; subitems: PresentationSubitem[]
}
export type Presentation = {
  program: { id: number; title: string; date: string; start_time: string | null; location: string | null; status: string }
  // Data e hora de início com fuso (ex.: "2026-11-21T09:00:00-03:00"); null sem horário de início.
  starts_at: string | null
  total_duration_minutes: number
  steps: PresentationStep[]
}

// Posições da apresentação: OPENING é a tela de abertura (antes do primeiro item);
// steps.length é a tela de encerramento. Entre elas, o índice da etapa atual.
export const OPENING = -1

// Avança (+1) ou volta (-1) sem sair dos limites: da abertura não se volta e do encerramento não se avança.
// Sem itens, não há para onde ir: a tela fica na abertura.
export function move(position: number, delta: number, total: number) {
  if (total === 0) return OPENING
  return Math.min(Math.max(position + delta, OPENING), total)
}
export const canGoBack = (position: number) => position > OPENING
export const canGoForward = (position: number, total: number) => total > 0 && position < total

// Cronômetro da etapa atual. Guardamos o momento em que começou e quanto tempo ficou pausado,
// em vez de um contador que soma 1 por segundo: assim o tempo continua certo mesmo se a aba ficar em segundo plano.
export type Timer = { startedAt: number; pausedAt: number | null; pausedMs: number }
export const startTimer = (now: number): Timer => ({ startedAt: now, pausedAt: null, pausedMs: 0 })
export function togglePause(timer: Timer, now: number): Timer {
  if (timer.pausedAt === null) return { ...timer, pausedAt: now }
  return { ...timer, pausedAt: null, pausedMs: timer.pausedMs + (now - timer.pausedAt) }
}
export function elapsedSeconds(timer: Timer, now: number) {
  const end = timer.pausedAt ?? now
  return Math.max(0, Math.floor((end - timer.startedAt - timer.pausedMs) / 1000))
}

// O que o relógio grande mostra para uma etapa:
// - com duração: contagem regressiva; ao chegar a zero, passa a contar o tempo excedido (overtime);
// - sem duração: não há o que contar para trás, então mostra o tempo decorrido.
export type StepClock =
  | { mode: 'countdown'; seconds: number; overtime: boolean }
  | { mode: 'elapsed'; seconds: number }
export function stepClock(countdownSeconds: number | null, elapsed: number): StepClock {
  if (countdownSeconds === null) return { mode: 'elapsed', seconds: elapsed }
  const remaining = countdownSeconds - elapsed
  return remaining >= 0
    ? { mode: 'countdown', seconds: remaining, overtime: false }
    : { mode: 'countdown', seconds: -remaining, overtime: true }
}

// Segundos que faltam para o programa começar; null se não há horário de início ou se já começou.
export function secondsUntilStart(startsAt: string | null, now: number) {
  if (!startsAt) return null
  const start = Date.parse(startsAt)
  if (Number.isNaN(start) || start <= now) return null
  return Math.ceil((start - now) / 1000)
}

// 75 → "01:15"; 3725 → "1:02:05"; 90061 → "1d 01:01:01" (contagem para um programa em outro dia).
export function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(seconds % 60).padStart(2, '0')
  const mm = String(minutes).padStart(2, '0')
  if (days > 0) return `${days}d ${String(hours).padStart(2, '0')}:${mm}:${rest}`
  return hours > 0 ? `${hours}:${mm}:${rest}` : `${mm}:${rest}`
}

// Texto com horário e duração de uma etapa, sem inventar o que não foi informado.
// Ex.: "09:05–09:15 · 10 min", "09:00", "40 min" ou "" (sem horário nem duração).
export function stepSchedule(step: Pick<PresentationStep, 'start_time' | 'duration_minutes' | 'end_time'>) {
  const time = step.start_time ? step.start_time + (step.end_time ? '–' + step.end_time : '') : ''
  const duration = step.duration_minutes ? step.duration_minutes + ' min' : ''
  return [time, duration].filter(Boolean).join(' · ')
}
