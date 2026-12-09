import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initials } from './initials.ts'

test('usa a primeira letra do primeiro e do último nome', () => {
  assert.equal(initials('Ana Maria Souza'), 'AS')
  assert.equal(initials('  joão   silva '), 'JS')
})

test('nome único usa as duas primeiras letras e nome vazio vira "?"', () => {
  assert.equal(initials('Ana'), 'AN')
  assert.equal(initials('   '), '?')
})
