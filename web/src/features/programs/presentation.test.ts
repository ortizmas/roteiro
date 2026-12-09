// Testes das regras do modo de apresentação, com o executor de testes nativo do Node (npm test).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  OPENING, canGoBack, canGoForward, elapsedSeconds, formatClock, move, secondsUntilStart,
  startTimer, stepClock, stepSchedule, togglePause,
} from './presentation.ts'

test('transições ficam entre a abertura e o encerramento', () => {
  // 3 itens: abertura (-1), itens 0..2 e encerramento (3).
  assert.equal(move(OPENING, 1, 3), 0)
  assert.equal(move(2, 1, 3), 3)
  assert.equal(move(3, 1, 3), 3) // não passa do encerramento
  assert.equal(move(0, -1, 3), OPENING)
  assert.equal(move(OPENING, -1, 3), OPENING) // não volta antes da abertura
  assert.equal(canGoBack(OPENING), false)
  assert.equal(canGoForward(3, 3), false)
  assert.equal(canGoForward(2, 3), true)
})

test('programa sem itens fica na abertura', () => {
  assert.equal(move(OPENING, 1, 0), OPENING)
  assert.equal(canGoForward(OPENING, 0), false)
})

test('item com duração faz contagem regressiva e depois conta o excesso', () => {
  assert.deepEqual(stepClock(600, 0), { mode: 'countdown', seconds: 600, overtime: false })
  assert.deepEqual(stepClock(600, 600), { mode: 'countdown', seconds: 0, overtime: false })
  assert.deepEqual(stepClock(600, 615), { mode: 'countdown', seconds: 15, overtime: true })
})

test('item sem duração mostra o tempo decorrido', () => {
  assert.deepEqual(stepClock(null, 42), { mode: 'elapsed', seconds: 42 })
})

test('pausa congela o cronômetro e a retomada desconta o tempo parado', () => {
  let timer = startTimer(0)
  assert.equal(elapsedSeconds(timer, 10_000), 10)
  timer = togglePause(timer, 10_000)
  assert.equal(elapsedSeconds(timer, 70_000), 10)
  timer = togglePause(timer, 70_000)
  assert.equal(elapsedSeconds(timer, 75_000), 15)
})

test('contagem até o início usa o fuso informado pela API', () => {
  const start = '2026-11-21T09:00:00-03:00'
  assert.equal(secondsUntilStart(start, Date.parse('2026-11-21T11:58:30Z')), 90)
  assert.equal(secondsUntilStart(start, Date.parse('2026-11-21T12:00:00Z')), null) // já começou
  assert.equal(secondsUntilStart(null, 0), null) // programa sem horário de início
})

test('formata o relógio', () => {
  assert.equal(formatClock(75), '01:15')
  assert.equal(formatClock(3725), '1:02:05')
  assert.equal(formatClock(90061), '1d 01:01:01')
  assert.equal(formatClock(-5), '00:00')
})

test('horário e duração aparecem só quando informados', () => {
  assert.equal(stepSchedule({ start_time: '09:05', duration_minutes: 10, end_time: '09:15' }), '09:05–09:15 · 10 min')
  assert.equal(stepSchedule({ start_time: '09:00', duration_minutes: null, end_time: null }), '09:00')
  assert.equal(stepSchedule({ start_time: null, duration_minutes: 40, end_time: null }), '40 min')
  assert.equal(stepSchedule({ start_time: null, duration_minutes: null, end_time: null }), '')
})
