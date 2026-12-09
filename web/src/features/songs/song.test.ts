import { test } from 'node:test'
import assert from 'node:assert/strict'
import { songDetail, songsCount } from './song.ts'

test('resumo da biblioteca com e sem busca', () => {
  assert.equal(songsCount(0, ''), 'Biblioteca vazia')
  assert.equal(songsCount(1, ''), '1 música na biblioteca')
  assert.equal(songsCount(1200, ''), '1.200 músicas na biblioteca')
  assert.equal(songsCount(0, 'graça'), 'Nada encontrado para “graça”')
  assert.equal(songsCount(2, 'graça'), '2 músicas para “graça”')
})

test('detalhe junta artista e tom', () => {
  assert.equal(songDetail({ id: 1, title: 'A', artist: 'Fulano', key: 'G', link: null }), 'Fulano · Tom G')
  assert.equal(songDetail({ id: 1, title: 'A', artist: null, key: null, link: null }), '')
})
