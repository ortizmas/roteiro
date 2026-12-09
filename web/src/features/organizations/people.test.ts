import { test } from 'node:test'
import assert from 'node:assert/strict'
import { peopleCount, phoneHref, toPersonBody, toPersonFields } from './people.ts'

test('campos vazios ou só com espaços viram null', () => {
  assert.deepEqual(toPersonBody({ name: ' Ana ', phone: ' ', email: '' }), { name: 'Ana', phone: null, email: null })
  assert.deepEqual(toPersonBody({ name: 'Ana', phone: '(11) 9999-0000', email: 'ana@example.com' }),
    { name: 'Ana', phone: '(11) 9999-0000', email: 'ana@example.com' })
})

test('pessoa sem telefone ou e-mail preenche o formulário com texto vazio', () => {
  assert.deepEqual(toPersonFields({ id: 1, name: 'Ana', phone: null, email: null }), { name: 'Ana', phone: '', email: '' })
})

test('contagem no singular, no plural e vazia', () => {
  assert.equal(peopleCount(0), 'Nenhuma pessoa cadastrada')
  assert.equal(peopleCount(1), '1 pessoa cadastrada')
  assert.equal(peopleCount(1200), '1.200 pessoas cadastradas')
})

test('link de telefone mantém só dígitos e +', () => {
  assert.equal(phoneHref('+55 (11) 98888-7777'), 'tel:+5511988887777')
})
