import { test } from 'node:test'
import assert from 'node:assert/strict'
import { membersCount } from './members.ts'

test('contagem de membros no singular, no plural e vazia', () => {
  assert.equal(membersCount(0), 'Nenhum membro')
  assert.equal(membersCount(1), '1 membro')
  assert.equal(membersCount(1500), '1.500 membros')
})
