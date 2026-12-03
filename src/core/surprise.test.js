import { describe, expect, test } from 'bun:test'

import { chainError, voicesThrough } from './chains.js'
import { EFFECTS, normalizeParam } from './effects.js'
import { MAX_NODES, createInitialState, reducer } from './state.js'
import {
  NICE,
  VOICE_VOLUME,
  niceSettings,
  pickTypes,
  seededRandom
} from './surprise.js'
import { VOICES, VOICE_IDS } from './voices.js'

function run(state, ...actions) {
  return actions.reduce((s, a) => reducer(s, a), state)
}

function deepFreeze(obj) {
  Object.values(obj).forEach((v) => {
    if (v && typeof v === 'object') deepFreeze(v)
  })
  return Object.freeze(obj)
}

function fresh() {
  return deepFreeze(createInitialState())
}

const surprise = (seed) => ({ type: 'SURPRISE', seed })

// Все правила, которые сюрприз обязан соблюдать
function checkRules(state) {
  const ids = Object.keys(state.nodes)

  // Значения допустимы и лежат в «красивых» пределах
  ids.forEach((id) => {
    const { type, settings } = state.nodes[id]
    Object.entries(settings).forEach(([name, value]) => {
      expect(normalizeParam(type, name, value)).toEqual(value)
      const nice = NICE[type]?.[name]
      if (Array.isArray(nice) && typeof nice[0] === 'number') {
        expect(value).toBeGreaterThanOrEqual(nice[0] - 0.01)
        expect(value).toBeLessThanOrEqual(nice[1] + 0.01)
      } else if (Array.isArray(nice)) {
        expect(nice).toContain(value)
      }
    })
  })

  // Каждый голос подключён хотя бы к одному эффекту
  VOICE_IDS.forEach((voice) => {
    expect(state.links.some((l) => l.voice === voice)).toBe(true)
  })

  // Связи — только с существующими карточками, без повторов
  const linkKeys = state.links.map((l) => `${l.voice}>${l.node}`)
  expect(new Set(linkKeys).size).toBe(linkKeys.length)
  state.links.forEach((l) => expect(state.nodes[l.node]).toBeDefined())

  // Цепочки по правилам: без себя, повторов и кругов
  state.chains.forEach((c, i) => {
    const others = { ...state, chains: state.chains.filter((_, j) => j !== i) }
    expect(chainError(others, c.from, c.to)).toBeNull()
  })

  // Ни один эффект не молчит
  ids.forEach((id) =>
    expect(voicesThrough(state, id).length).toBeGreaterThan(0)
  )

  expect(ids.length).toBeLessThanOrEqual(MAX_NODES)
}

describe('Surprise Me: что меняется', () => {
  test('карточки остаются те же и на тех же местах', () => {
    const before = fresh()
    const after = run(before, surprise(1))
    expect(Object.keys(after.nodes)).toEqual(Object.keys(before.nodes))
    Object.keys(before.nodes).forEach((id) => {
      expect(after.nodes[id].type).toBe(before.nodes[id].type)
    })
    expect(after.layout).toEqual(before.layout)
  })

  test('ручки меняются', () => {
    const before = fresh()
    const after = run(before, surprise(7))
    const changed = Object.keys(before.nodes).some(
      (id) =>
        JSON.stringify(after.nodes[id].settings) !==
        JSON.stringify(before.nodes[id].settings)
    )
    expect(changed).toBe(true)
  })

  test('темп, панораму голосов и интерфейс не трогает', () => {
    const before = run(
      fresh(),
      { type: 'SET_TEMPO', bpm: 112 },
      { type: 'SET_VOICE', voice: 'lead', key: 'volume', value: 33 },
      { type: 'SET_VOICE', voice: 'bass', key: 'instrument', value: 'harp' },
      { type: 'SET_VOICE', voice: 'extra', key: 'pan', value: 0.3 }
    )
    const after = run(before, surprise(3))
    expect(after.tempo).toBe(112)
    VOICE_IDS.forEach((id) => {
      expect(after.voices[id].pan).toBe(before.voices[id].pan)
    })
    expect(after.ui).toEqual(before.ui)
  })

  test('голосам — инструмент из их списка и громкость 60–90', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { voices } = run(fresh(), surprise(seed))
      VOICE_IDS.forEach((id) => {
        expect(VOICES[id].instruments).toContain(voices[id].instrument)
        expect(Number.isInteger(voices[id].volume)).toBe(true)
        expect(voices[id].volume).toBeGreaterThanOrEqual(VOICE_VOLUME[0])
        expect(voices[id].volume).toBeLessThanOrEqual(VOICE_VOLUME[1])
      })
    }
  })

  test('за несколько сюрпризов встречаются все инструменты голоса', () => {
    const seen = { lead: new Set(), bass: new Set(), extra: new Set() }
    for (let seed = 1; seed <= 60; seed++) {
      const { voices } = run(fresh(), surprise(seed))
      VOICE_IDS.forEach((id) => seen[id].add(voices[id].instrument))
    }
    VOICE_IDS.forEach((id) => {
      expect(seen[id].size).toBe(VOICES[id].instruments.length)
    })
  })

  test('заглушённый голос (громкость 0) сюрприз снова делает слышным', () => {
    const muted = run(fresh(), {
      type: 'SET_VOICE',
      voice: 'bass',
      key: 'volume',
      value: 0
    })
    const after = run(muted, surprise(11))
    expect(after.voices.bass.volume).toBeGreaterThanOrEqual(VOICE_VOLUME[0])
  })

  test('одно зерно — один и тот же сюрприз, разные — разные', () => {
    const a = run(fresh(), surprise(42))
    const b = run(fresh(), surprise(42))
    const c = run(fresh(), surprise(43))
    expect(a).toEqual(b)
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c))
  })

  test('без зерна ничего не происходит', () => {
    const s = fresh()
    expect(reducer(s, { type: 'SURPRISE' })).toBe(s)
    expect(reducer(s, { type: 'SURPRISE', seed: 'x' })).toBe(s)
  })
})

describe('Surprise Me: правила соблюдаются всегда', () => {
  test('300 сюрпризов подряд со стартового поля', () => {
    let state = fresh()
    for (let seed = 1; seed <= 300; seed++) {
      state = run(state, surprise(seed))
      checkRules(state)
    }
  })

  test('пустое поле: появляются 3–4 разных эффекта, все звучат', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const state = run(fresh(), { type: 'RESET_NODES' }, surprise(seed))
      const types = Object.values(state.nodes).map((n) => n.type)
      expect(types.length).toBeGreaterThanOrEqual(3)
      expect(types.length).toBeLessThanOrEqual(4)
      expect(new Set(types).size).toBe(types.length)
      checkRules(state)
    }
  })

  test('полное поле из 12 карточек остаётся полным', () => {
    const full = run(fresh(), {
      type: 'ADD_NODES',
      types: [
        'chorus',
        'distortion',
        'phaser',
        'pitchShift',
        'delay',
        'vibrato',
        'reverb',
        'chorus'
      ]
    })
    expect(Object.keys(full.nodes).length).toBe(12)
    for (let seed = 1; seed <= 50; seed++) {
      const state = run(full, surprise(seed))
      expect(Object.keys(state.nodes).length).toBe(12)
      checkRules(state)
    }
  })

  test('одна карточка: все голоса идут в неё, цепочек нет', () => {
    const one = run(
      fresh(),
      { type: 'DELETE_NODES', nodeIds: ['n2', 'n3', 'n4'] },
      surprise(5)
    )
    expect(one.chains).toEqual([])
    VOICE_IDS.forEach((voice) => {
      expect(one.links).toContainEqual({ voice, node: 'n1' })
    })
  })
})

describe('Красивые пределы', () => {
  test('пределы есть только у существующих параметров и внутри диапазона', () => {
    Object.entries(NICE).forEach(([type, params]) => {
      Object.entries(params).forEach(([name, nice]) => {
        const param = EFFECTS[type].params[name]
        expect(param).toBeDefined()
        if (param.kind === 'range') {
          expect(nice[0]).toBeGreaterThanOrEqual(param.min)
          expect(nice[1]).toBeLessThanOrEqual(param.max)
        } else {
          nice.forEach((v) => expect(param.options).toContain(v))
        }
      })
    })
  })

  test('у каждого эффекта набор настроек полный', () => {
    const random = seededRandom(9)
    Object.keys(EFFECTS).forEach((type) => {
      expect(Object.keys(niceSettings(type, random)).sort()).toEqual(
        Object.keys(EFFECTS[type].params).sort()
      )
    })
  })

  test('на пустое поле — 3 или 4 разных типа', () => {
    for (let seed = 1; seed < 50; seed++) {
      const types = pickTypes(seededRandom(seed))
      expect([3, 4]).toContain(types.length)
      expect(new Set(types).size).toBe(types.length)
    }
  })
})
