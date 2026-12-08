import { client } from '../auth/session'
import { organizationPath, write } from '../organizations/management'
import type { Role } from '../organizations/management'
import type { Organization } from '../organizations/organization'

// Convite pendente, como o admin vê na lista. O token nunca vem: ele só vai no e-mail.
export type Invitation = {
  id: number; email: string; role: Role; expires_at: string; expired: boolean
  invited_by: string | null; created_at: string
}

// Resumo que a pessoa convidada vê ao abrir o link do e-mail.
export type InvitationPreview = { email: string; role: Role; expires_at: string; organization: { name: string } }

export type InvitationInput = { email: string; role: Role }

const invitationsUrl = (slug: string) => organizationPath(slug) + '/invitations'
const tokenUrl = (token: string) => '/api/v1/invitations/' + encodeURIComponent(token)

// GET .../invitations: só convites ainda não aceitos (os vencidos vêm com expired = true).
export async function fetchInvitations(slug: string, signal: AbortSignal) {
  const response = await client.get<{ data: Invitation[] }>(invitationsUrl(slug), { signal })
  return response.data.data
}

// POST .../invitations: a API grava o convite e envia o e-mail. Repetir o e-mail troca o convite anterior.
export async function sendInvitation(slug: string, input: InvitationInput) {
  const response = await write('post', invitationsUrl(slug), input)
  return (response.data as { data: Invitation }).data
}

export async function cancelInvitation(slug: string, id: number) {
  await write('delete', invitationsUrl(slug) + '/' + id)
}

// GET /invitations/{token}: não exige login. 404 = inválido ou já usado; 410 = vencido.
export async function fetchInvitationPreview(token: string, signal: AbortSignal) {
  const response = await client.get<{ data: InvitationPreview }>(tokenUrl(token), { signal })
  return response.data.data
}

// POST /invitations/{token}/accept: exige login com o mesmo e-mail do convite.
export async function acceptInvitation(token: string) {
  const response = await write('post', tokenUrl(token) + '/accept')
  return (response.data as { data: { organization: Organization; role: Role } }).data
}
