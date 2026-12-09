// Regras puras dos convites (testadas com node --test).
import { formatDateTime } from './format.ts'

// "Vale até 15/12/2026, 16:30" ou "Venceu em 15/12/2026, 16:30".
export function invitationValidity(invitation: { expires_at: string; expired: boolean }): string {
  return (invitation.expired ? 'Venceu em ' : 'Vale até ') + formatDateTime(invitation.expires_at)
}
