import { describe, expect, test } from 'bun:test'

import { barMs, ease, glideTracks, glideValue, trackKey } from './glide.js'
import { createInitialState, reducer } from './state.js'

function run(state, ...actions) {
  return actions.reduce((s, a) => reducer(s, a), state)
}

describe('Длительность и разгон', () => {
  test('такт при 80 BPM — 3 секунды, при 120 — 2', () => {
    expect(barMs(80)).toBeCloseTo(3000)
    expect(barMs(120)).toBeCloseTo(2000)
  })

  test('ход начинается и кончается плавно', () => {
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    expect(ease(0.5)).toBeCloseTo(0.5)
    expect(ease(0.1)).toBeLessThan(0.1)
    expect(ease(0.9)).toBeGreaterThan(0.9)
    expect(ease(-1)).toBe(0)
    expect(ease(2)).toBe(1)
  })
})

describe('Какие ручки едут', () => {
  test('после сюрприза едут изменившиеся ручки и громкость голосов', () => {
    const before = createInitialState()
    const after = run(before, { type: 'SURPRISE', seed: 5 })
    const tracks = glideTracks(before, after)

    expect(tracks.length).toBeGreaterThan(0)
    tracks.forEach((track) => {
      expect(track.from).not.toBe(track.to)
      expect(typeof track.from).toBe('number')
    })
    const keys = tracks.map((t) => trackKey(t.property))
    expect(keys.some((k) => k.startsWith('voices/'))).toBe(true)
    expect(keys.some((k) => k.startsWith('nodes/'))).toBe(true)
  })

  test('переключатели не едут: время Delay, PingPong, форма волны', () => {
    const before = createInitialState()
    const after = run(before, { type: 'SURPRISE', seed: 5 })
    glideTracks(before, after).forEach((track) => {
      expect(['timeL', 'timeR', 'pingPong', 'wave', 'interval']).not.toContain(
        track.property[3]
      )
    })
  })

  test('новые карточки на пустом поле не едут — появляются сразу', () => {
    const empty = run(createInitialState(), { type: 'RESET_NODES' })
    const after = run(empty, { type: 'SURPRISE', seed: 2 })
    const nodeTracks = glideTracks(empty, after).filter(
      (t) => t.property[0] === 'nodes'
    )
    expect(nodeTracks).toEqual([])
  })

  test('без изменений — ехать нечему', () => {
    const state = createInitialState()
    expect(glideTracks(state, state)).toEqual([])
  })
})

describe('Ход ручки', () => {
  const linear = {
    property: ['nodes', 'n1', 'settings', 'mix'],
    from: 0.2,
    to: 0.8,
    range: { min: 0, max: 1, scale: 'linear' }
  }

  test('начало, середина и конец', () => {
    expect(glideValue(linear, 0)).toBe(0.2)
    expect(glideValue(linear, 0.5)).toBeCloseTo(0.5)
    expect(glideValue(linear, 1)).toBe(0.8)
  })

  test('частота едет по логарифмической шкале, как её ручка', () => {
    const log = {
      property: ['nodes', 'n1', 'settings', 'rate'],
      from: 1,
      to: 4,
      range: { min: 0.5, max: 8, scale: 'log' }
    }
    // Середина хода на логарифмической шкале — 2 Гц, а не 2.5
    expect(glideValue(log, 0.5)).toBeCloseTo(2)
  })

  test('ход идёт без скачков в одну сторону', () => {
    let last = glideValue(linear, 0)
    for (let i = 1; i <= 20; i++) {
      const value = glideValue(linear, i / 20)
      expect(value).toBeGreaterThanOrEqual(last)
      last = value
    }
  })
})

describe('Несколько изменений одним действием', () => {
  test('SET_MANY меняет ручки и громкость сразу', () => {
    const s = run(createInitialState(), {
      type: 'SET_MANY',
      changes: [
        { property: ['nodes', 'n1', 'settings', 'mix'], value: 0.9 },
        { property: ['voices', 'bass', 'volume'], value: 55 },
        { property: ['nodes', 'n99', 'settings', 'mix'], value: 0.1 }
      ]
    })
    expect(s.nodes.n1.settings.mix).toBe(0.9)
    expect(s.voices.bass.volume).toBe(55)
  })

  test('пустой список ничего не меняет', () => {
    const s = createInitialState()
    expect(reducer(s, { type: 'SET_MANY', changes: [] })).toBe(s)
    expect(reducer(s, { type: 'SET_MANY' })).toBe(s)
  })
})
