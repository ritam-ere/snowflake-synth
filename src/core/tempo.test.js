import { describe, expect, test } from 'bun:test'

import { TEMPO, clampTempo, noteSeconds } from './tempo.js'

describe('Пределы темпа', () => {
  test('на старте 80 BPM, как в MIDI мелодии', () => {
    expect(TEMPO.default).toBe(80)
  })

  test('темп не выходит за 60–140', () => {
    expect(clampTempo(59)).toBe(60)
    expect(clampTempo(20)).toBe(60)
    expect(clampTempo(141)).toBe(140)
    expect(clampTempo(300)).toBe(140)
    expect(clampTempo(60)).toBe(60)
    expect(clampTempo(140)).toBe(140)
  })

  test('темп — целое число', () => {
    expect(clampTempo(80.4)).toBe(80)
    expect(clampTempo(80.6)).toBe(81)
  })

  test('не число — null', () => {
    expect(clampTempo('90')).toBeNull()
    expect(clampTempo(NaN)).toBeNull()
    expect(clampTempo(undefined)).toBeNull()
  })
})

describe('Доли такта в секундах', () => {
  test('при 80 BPM: четверть 0.75 с, восьмая 0.375 с, половинная 1.5 с', () => {
    expect(noteSeconds('4n', 80)).toBeCloseTo(0.75)
    expect(noteSeconds('8n', 80)).toBeCloseTo(0.375)
    expect(noteSeconds('2n', 80)).toBeCloseTo(1.5)
  })

  test('самое длинное эхо Delay — половинная при 60 BPM, 2 с', () => {
    expect(noteSeconds('2n', TEMPO.min)).toBeCloseTo(2)
  })

  test('самое короткое — восьмая при 140 BPM', () => {
    expect(noteSeconds('8n', TEMPO.max)).toBeCloseTo(0.2143, 3)
  })

  test('неизвестная длительность — ошибка', () => {
    expect(() => noteSeconds('4t', 80)).toThrow()
  })
})
