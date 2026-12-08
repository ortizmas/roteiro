import { client } from '../auth/session'
import { write } from '../organizations/management'
import type { Program } from './program'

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

// Endereço da página pública no próprio frontend (rota /p/:token do React Router).
export const publicProgramLink = (token: string) => window.location.origin + '/p/' + token
