export type Person = { id: number; name: string }
export type Item = {
  id: number; title: string; start_time: string | null; duration_minutes: number | null
  notes: string | null; status: string; people: Person[]; subitems?: Item[]
}
export type Section = { id: number; title: string; items: Item[] }
export type Program = {
  id: number; title: string; date: string; start_time: string | null; location: string | null
  // Token do link público; null quando o link está desativado.
  status: string; public_token: string | null; sections: Section[]
  // Quando o programa foi gerado por uma repetição: id do programa de origem da série (só no detalhe).
  series_program_id?: number | null
}

// Repetição semanal de um programa (EXT-02). O programa que guarda a regra é a "origem" da série.
export type Recurrence = {
  id: number; program_id: number; interval_weeks: number; ends_on: string; copy_people: boolean
  // Datas da série que ainda não têm programa: é o que o botão "Gerar" vai criar.
  pending_dates: string[]
  occurrences: { id: number; title: string; date: string; status: string }[]
}
export type RecurrenceInput = { interval_weeks: number; ends_on: string; copy_people: boolean }

// "2026-12-19" → "19/12/2026"
export const formatDate = (date: string) => date.split('-').reverse().join('/')

// Nome do dia da semana de uma data "AAAA-MM-DD" (ex.: "sábado").
// Montamos a data com ano, mês e dia separados para o navegador não aplicar fuso horário (new Date('2026-12-19') seria UTC).
export function weekdayName(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', { weekday: 'long' })
}
export const programStatuses = { draft: 'Rascunho', published: 'Publicado' }
export const itemStatuses = { pending: 'Pendente', confirmed: 'Confirmado' }

// Soma minutos a um horário "HH:MM" e devolve no mesmo formato (passando da meia-noite, volta para 00:00).
// Usada pelo formulário de itens (sugestão do próximo horário) e pela prévia do recálculo.
export function addMinutes(time: string, minutes: number) {
  const [hours, mins] = time.split(':').map(Number)
  const total = (hours * 60 + mins + minutes) % (24 * 60)
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0')
}

// Prévia do recálculo de horários, com a mesma regra da API: parte do início do programa,
// soma só as durações dos itens de primeiro nível e ignora os itens sem duração.
// Devolve o horário em que o último item com duração termina, ou undefined se não há o que recalcular.
export function recalculatedEnd(program: Program) {
  if (!program.start_time) return undefined
  const durations = program.sections.flatMap((section) => section.items)
    .map((item) => item.duration_minutes ?? 0).filter((minutes) => minutes > 0)
  if (durations.length === 0) return undefined
  return addMinutes(program.start_time, durations.reduce((sum, minutes) => sum + minutes, 0))
}

// Endereço (no frontend) da página de um programa. Como é uma URL de verdade,
// dá para recarregar, voltar com o botão do navegador e mandar o link para alguém da equipe.
export const programPath = (slug: string, programId: number) =>
  '/o/' + encodeURIComponent(slug) + '/programas/' + programId

// Endereço da lista de programas da instituição (a área padrão da instituição).
export const programListPath = (slug: string) => '/o/' + encodeURIComponent(slug)

// Ao navegar, mandamos um aviso curto no "state" da navegação (ex.: "Programa duplicado").
// O state pode ser qualquer coisa, então conferimos o formato antes de usar.
export function navigationFeedback(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'feedback' in state && typeof state.feedback === 'string') {
    return state.feedback
  }
  return ''
}
