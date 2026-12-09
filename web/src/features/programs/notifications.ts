// Avisos por e-mail aos responsáveis do programa (EXT-04). Tipos e regras puras, testadas com node --test.

export type NotificationStatus = 'sent' | 'pending' | 'not_sent' | 'no_email'
export type ResponsibleNotice = {
  person: { id: number; name: string; email: string | null }
  status: NotificationStatus
  sent_at: string | null
  // Itens (e subitens) pelos quais a pessoa responde, já com horário e bloco.
  assignments: string[]
}

export const notificationLabels: Record<NotificationStatus, string> = {
  sent: 'Avisado',
  pending: 'Na fila',
  not_sent: 'Ainda não avisado',
  no_email: 'Sem e-mail',
}

// Quantas pessoas o botão "Avisar" ainda alcança: as que têm e-mail e não receberam o aviso.
export const awaitingNotice = (notices: ResponsibleNotice[]) =>
  notices.filter((notice) => notice.status === 'not_sent' || notice.status === 'pending').length

// Por que o botão fica desativado (ou undefined quando pode avisar). Mesmas regras da API, só para orientar.
export function notifyBlockReason(program: { status: string; date: string }, notices: ResponsibleNotice[], today: string) {
  if (program.status !== 'published') return 'Publique o programa para avisar os responsáveis.'
  if (program.date < today) return 'Este programa já aconteceu.'
  if (notices.length === 0) return 'Nenhum item tem responsável.'
  if (notices.every((notice) => notice.status === 'no_email')) return 'Cadastre o e-mail dos responsáveis em Pessoas.'
  if (awaitingNotice(notices) === 0) return 'Todos os responsáveis com e-mail já foram avisados.'
  return undefined
}

// Mensagem depois do envio. "queued" vem de meta.queued da API.
export const queuedMessage = (queued: number) =>
  queued === 0 ? 'Ninguém novo para avisar.' : queued === 1 ? '1 aviso enviado para a fila.' : `${queued} avisos enviados para a fila.`

// Data de hoje "AAAA-MM-DD" no fuso de São Paulo, o mesmo que a API usa para decidir se o programa já passou.
export const todayInSaoPaulo = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
