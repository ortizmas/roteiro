import { client } from '../auth/session'
import { write } from '../organizations/management'
import type { ResponsibleNotice } from './notifications'
import type { Presentation } from './presentation'
import type { Program, Recurrence, RecurrenceInput } from './program'

export type DuplicateProgramInput = { title: string; date: string; copy_people: boolean }

// POST .../programs/{id}/duplicate: a API copia blocos, itens e subitens e devolve o novo programa (sempre rascunho).
export async function duplicateProgram(programUrl: string, input: DuplicateProgramInput) {
  const response = await write('post', programUrl + '/duplicate', input)
  return (response.data as { data: Program }).data
}

// GET .../programs/{id}/export/whatsapp: o texto já vem pronto, com *negrito* e _itálico_ do WhatsApp.
export async function exportWhatsappText(programUrl: string) {
  const response = await client.get<{ data: { format: 'whatsapp'; text: string } }>(programUrl + '/export/whatsapp')
  return response.data.data.text
}

// GET .../programs/{id}/export/pdf: pedimos a resposta como Blob (arquivo binário), não como JSON.
export async function downloadProgramPdf(programUrl: string, fallbackName: string) {
  const response = await client.get<Blob>(programUrl + '/export/pdf', { responseType: 'blob' })
  // O nome do arquivo vem do servidor no cabeçalho Content-Disposition.
  const disposition = String(response.headers['content-disposition'] ?? '')
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName

  // Para "baixar" um Blob no navegador, criamos um link temporário e clicamos nele.
  const link = document.createElement('a')
  link.href = URL.createObjectURL(response.data)
  link.download = filename
  link.click()
  // Libera a memória do Blob depois que o navegador iniciou o download.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// POST .../public-link gera um token novo (o link antigo para de funcionar); DELETE desativa o link.
// As duas rotas devolvem o programa atualizado, com o campo public_token.
export async function regeneratePublicLink(programUrl: string) {
  const response = await write('post', programUrl + '/public-link')
  return (response.data as { data: Program }).data
}

export async function revokePublicLink(programUrl: string) {
  const response = await write('delete', programUrl + '/public-link')
  return (response.data as { data: Program }).data
}

// POST .../recalculate-times: a API reescreve os horários a partir das durações e devolve o programa completo.
export async function recalculateTimes(programUrl: string) {
  const response = await write('post', programUrl + '/recalculate-times')
  return (response.data as { data: Program }).data
}

// Repetição semanal (EXT-02). GET devolve { data: null } quando o programa não se repete.
export async function getRecurrence(programUrl: string, signal?: AbortSignal) {
  return (await client.get<{ data: Recurrence | null }>(programUrl + '/recurrence', { signal })).data.data
}

// PUT cria ou substitui a regra. Programas já gerados não mudam.
export async function saveRecurrence(programUrl: string, input: RecurrenceInput) {
  const response = await write('put', programUrl + '/recurrence', input)
  return (response.data as { data: Recurrence }).data
}

// DELETE encerra a repetição; os programas já gerados continuam existindo.
export async function deleteRecurrence(programUrl: string) {
  await write('delete', programUrl + '/recurrence')
}

// POST .../generate cria só as datas que ainda faltam. Rodar de novo não duplica nada.
// meta.created diz quantos programas foram criados nesta chamada.
export async function generateOccurrences(programUrl: string) {
  const response = await write('post', programUrl + '/recurrence/generate')
  const body = response.data as { data: Recurrence; meta: { created: number } }
  return { recurrence: body.data, created: body.meta.created }
}

// Endereço da página pública no próprio frontend (rota /p/:token do React Router).
export const publicProgramLink = (token: string) => window.location.origin + '/p/' + token

// GET .../programs/{id}/presentation: roteiro do modo de apresentação (EXT-03), uma etapa por item, já na ordem.
export async function getPresentation(programUrl: string, signal?: AbortSignal) {
  return (await client.get<{ data: Presentation }>(programUrl + '/presentation', { signal })).data.data
}

// Avisos por e-mail aos responsáveis (EXT-04). GET mostra quem foi avisado; qualquer membro pode ver.
export async function getNotifications(programUrl: string, signal?: AbortSignal) {
  return (await client.get<{ data: ResponsibleNotice[] }>(programUrl + '/notifications', { signal })).data.data
}

// POST coloca na fila só quem ainda não recebeu. Repetir nunca manda o mesmo aviso duas vezes.
// meta.queued diz quantos avisos entraram na fila agora.
export async function notifyResponsibles(programUrl: string) {
  const response = await write('post', programUrl + '/notifications')
  const body = response.data as { data: ResponsibleNotice[]; meta: { queued: number } }
  return { notices: body.data, queued: body.meta.queued }
}
