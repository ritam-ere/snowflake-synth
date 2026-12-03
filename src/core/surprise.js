// Surprise Me (задача 4.1 ТЗ второго модуля). Чистые функции без React и
// Tone.js; случайность — от числа-зерна, поэтому один и тот же сюрприз
// можно повторить, а тесты не зависят от удачи.
//
// Что делает сюрприз:
//   — карточки не удаляет и не переставляет;
//   — каждой ручке эффекта даёт новое значение в «красивых» пределах
//     (NICE): без тишины, скрежета и бесконечного эха;
//   — заново раскладывает связи: каждый голос идёт в 1–2 эффекта, между
//     эффектами появляется до двух цепочек; каждый эффект что-то слышит;
//   — пустое поле: сначала кладёт 3–4 разных эффекта (это делает
//     редьюсер, см. pickTypes);
//   — голосам даёт случайный инструмент и громкость в пределах
//     VOICE_VOLUME (решено пользователем 4 декабря 2026);
//   — темп, сэмплер и Channel (панораму) голосов не трогает.

import { canChain, voicesThrough } from './chains.js'
import { EFFECTS, EFFECT_TYPES, normalizeParam } from './effects.js'
import { VOICES, VOICE_IDS } from './voices.js'

// «Красивые» пределы: [от, до] для ручек, список — для переключателей.
// Чего нет в таблице, берётся из всего диапазона параметра
export const NICE = {
  reverb: { decay: [0.3, 0.85], mix: [0.25, 0.6] },
  delay: { feedback: [0.2, 0.55], mix: [0.2, 0.5] },
  chorus: {
    depth: [0.3, 0.8],
    mix: [0.3, 0.7],
    wave: ['sine', 'triangle'],
    rate: [0.3, 2]
  },
  distortion: { drive: [0.1, 0.45], mix: [0.15, 0.45], tone: [2000, 7000] },
  phaser: { freq: [0.15, 1.5], mix: [0.3, 0.7], oct: [2, 4] },
  vibrato: { depth: [0.1, 0.45], mix: [0.3, 0.7], rate: [2, 7] },
  pitchShift: { mix: [0.15, 0.4] }
}

// Громкость голоса после сюрприза: не тише 60 (голос не теряется) и не
// громче 90 (запас до лимитера). Стартовая громкость — 80
export const VOICE_VOLUME = [60, 90]

// Генератор случайных чисел 0–1 от зерна (mulberry32): быстрый, и для
// одного зерна всегда одна и та же последовательность
export function seededRandom(seed) {
  let a = seed >>> 0
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick(list, random) {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))]
}

// Несколько разных элементов списка в случайном порядке
function sample(list, count, random) {
  const pool = [...list]
  const result = []
  while (result.length < count && pool.length > 0) {
    const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
    result.push(pool.splice(index, 1)[0])
  }
  return result
}

function round(value, step) {
  return Math.round(value / step) * step
}

// Новое значение одной ручки или переключателя
function niceValue(type, name, random) {
  const param = EFFECTS[type].params[name]
  const nice = NICE[type]?.[name]

  if (param.kind === 'toggle') return random() < 0.5
  if (param.kind === 'options') {
    return pick(Array.isArray(nice) ? nice : param.options, random)
  }

  const [lo, hi] = nice ?? [param.min, param.max]
  // Частоты — по логарифмической шкале, как ходят их ручки
  const value =
    param.scale === 'log'
      ? lo * Math.pow(hi / lo, random())
      : lo + (hi - lo) * random()
  // Округление: проценты — до 1%, октавы — до целых, герцы — до сотых
  const step = param.unit === 'oct' ? 1 : param.max >= 1000 ? 10 : 0.01
  return normalizeParam(type, name, round(value, step))
}

export function niceSettings(type, random) {
  const settings = {}
  Object.keys(EFFECTS[type].params).forEach((name) => {
    settings[name] = niceValue(type, name, random)
  })
  return settings
}

// Какие эффекты положить на пустое поле: 3–4 разных
export function pickTypes(random) {
  return sample(EFFECT_TYPES, random() < 0.5 ? 3 : 4, random)
}

// Новые ручки и связи для всех карточек на поле
export function shuffleSound(state, random) {
  const ids = Object.keys(state.nodes)
  if (ids.length === 0) return state

  const nodes = {}
  ids.forEach((id) => {
    const node = state.nodes[id]
    nodes[id] = { ...node, settings: niceSettings(node.type, random) }
  })

  // Каждый голос — в 1–2 эффекта
  const links = []
  VOICE_IDS.forEach((voice) => {
    const count = random() < 0.5 ? 1 : 2
    sample(ids, count, random).forEach((node) => links.push({ voice, node }))
  })

  // До двух цепочек; круги и повторы правила цепочек не пропустят
  let next = { ...state, nodes, links, chains: [] }
  const tries = ids.length < 2 ? 0 : Math.floor(random() * 3)
  for (let i = 0; i < tries; i++) {
    const [from, to] = sample(ids, 2, random)
    if (canChain(next, from, to)) {
      next = { ...next, chains: [...next.chains, { from, to }] }
    }
  }

  // Эффект, до которого не дошёл ни один голос, молчал бы — подключаем
  // к нему случайный голос
  ids.forEach((id) => {
    if (voicesThrough(next, id).length === 0) {
      next = {
        ...next,
        links: [...next.links, { voice: pick(VOICE_IDS, random), node: id }]
      }
    }
  })

  return next
}

// Голосам — случайный инструмент из их списка и новая громкость;
// Channel (панорама) остаётся прежним
export function shuffleVoices(state, random) {
  const [lo, hi] = VOICE_VOLUME
  const voices = {}
  VOICE_IDS.forEach((id) => {
    voices[id] = {
      ...state.voices[id],
      instrument: pick(VOICES[id].instruments, random),
      volume: Math.round(lo + (hi - lo) * random())
    }
  })
  return { ...state, voices }
}
