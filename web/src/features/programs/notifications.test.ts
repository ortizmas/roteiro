// Testes das regras do aviso aos responsáveis (EXT-04), com o executor nativo do Node (npm test).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { awaitingNotice, notifyBlockReason, queuedMessage, todayInSaoPaulo, type ResponsibleNotice } from './notifications.ts'

const notice = (status: ResponsibleNotice['status'], email: string | null = 'a@example.com'): ResponsibleNotice =>
  ({ person: { id: 1, name: 'Ana', email }, status, sent_at: null, assignments: [] })
const published = { status: 'published', date: '2026-11-21' }

test('conta só quem tem e-mail e ainda não recebeu', () => {
  assert.equal(awaitingNotice([notice('sent'), notice('pending'), notice('not_sent'), notice('no_email', null)]), 2)
})

test('explica por que não dá para avisar', () => {
  assert.equal(notifyBlockReason({ ...published, status: 'draft' }, [notice('not_sent')], '2026-11-20'),
    'Publique o programa para avisar os responsáveis.')
  assert.equal(notifyBlockReason(published, [notice('not_sent')], '2026-11-22'), 'Este programa já aconteceu.')
  assert.equal(notifyBlockReason(published, [], '2026-11-20'), 'Nenhum item tem responsável.')
  assert.equal(notifyBlockReason(published, [notice('no_email', null)], '2026-11-20'), 'Cadastre o e-mail dos responsáveis em Pessoas.')
  assert.equal(notifyBlockReason(published, [notice('sent'), notice('no_email', null)], '2026-11-20'),
    'Todos os responsáveis com e-mail já foram avisados.')
  // No próprio dia do programa ainda dá para avisar.
  assert.equal(notifyBlockReason(published, [notice('sent'), notice('not_sent')], '2026-11-21'), undefined)
})

test('mensagem após o envio', () => {
  assert.equal(queuedMessage(0), 'Ninguém novo para avisar.')
  assert.equal(queuedMessage(1), '1 aviso enviado para a fila.')
  assert.equal(queuedMessage(3), '3 avisos enviados para a fila.')
})

test('hoje segue o fuso de São Paulo', () => {
  // 01:00 UTC de 21/11 ainda é 20/11 em São Paulo (UTC-3).
  assert.equal(todayInSaoPaulo(new Date('2026-11-21T01:00:00Z')), '2026-11-20')
})
