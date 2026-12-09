import { test } from 'node:test'
import assert from 'node:assert/strict'
import { invitationValidity } from './invitation.ts'

test('mostra a validade no horário de Brasília', () => {
  assert.equal(invitationValidity({ expires_at: '2026-12-15T19:30:00Z', expired: false }), 'Vale até 15/12/2026, 16:30')
  assert.equal(invitationValidity({ expires_at: '2026-12-01T12:00:00Z', expired: true }), 'Venceu em 01/12/2026, 09:00')
})
