import { describe, expect, test } from 'bun:test'

import {
  SAMPLER_IDS,
  SAMPLER_LICENSE,
  SAMPLER_SOUNDS,
  inFMajor,
  nextSound
} from './sampler.js'

const SAMPLES_DIR = new URL('../assets/samples/', import.meta.url)

describe('Звуки сэмплера', () => {
  test('три звука: ножницы, бумага, бокалы', () => {
    expect(SAMPLER_IDS).toEqual(['scissors', 'paper', 'glass'])
    expect(Object.keys(SAMPLER_SOUNDS).sort()).toEqual([...SAMPLER_IDS].sort())
  })

  test('файлы лежат в проекте', async () => {
    for (const id of SAMPLER_IDS) {
      const file = Bun.file(new URL(SAMPLER_SOUNDS[id].file, SAMPLES_DIR))
      expect(await file.exists()).toBe(true)
      expect(file.size).toBeGreaterThan(1000)
    }
  })

  test('удар начинается почти сразу: тишина в начале срезана', () => {
    SAMPLER_IDS.forEach((id) => {
      const { offset } = SAMPLER_SOUNDS[id]
      expect(offset).toBeGreaterThanOrEqual(0)
      expect(offset).toBeLessThan(0.3)
    })
  })

  test('выравнивание громкости в разумных пределах', () => {
    SAMPLER_IDS.forEach((id) => {
      expect(Math.abs(SAMPLER_SOUNDS[id].gainDb)).toBeLessThanOrEqual(12)
    })
  })

  test('у каждого звука записан источник с Freesound', () => {
    SAMPLER_IDS.forEach((id) => {
      const { source } = SAMPLER_SOUNDS[id]
      expect(source.url).toMatch(/^https:\/\/freesound\.org\/s\/\d+\/$/)
      expect(source.author.length).toBeGreaterThan(0)
    })
    expect(SAMPLER_LICENSE.url).toContain('publicdomain/zero')
  })
})

describe('Бокал в тональности', () => {
  test('фа мажор: F G A B♭ C D E входят, F♯ и B — нет', () => {
    ;[65, 67, 69, 70, 72, 74, 76].forEach((midi) => {
      expect(inFMajor(midi)).toBe(true)
    })
    expect(inFMajor(66)).toBe(false) // F♯
    expect(inFMajor(71)).toBe(false) // B
  })

  test('звон бокала — нота фа мажора, подстройка не нужна', () => {
    const { midi, detune } = SAMPLER_SOUNDS.glass
    expect(inFMajor(midi + detune / 100)).toBe(true)
    expect(detune).toBe(0)
  })
})

describe('Выбор следующего звука', () => {
  test('один и тот же звук не звучит два раза подряд', () => {
    let last = null
    for (let i = 0; i < 300; i++) {
      const next = nextSound(last)
      expect(next).not.toBe(last)
      expect(SAMPLER_IDS).toContain(next)
      last = next
    }
  })

  test('из двух оставшихся — по случайному числу', () => {
    expect(nextSound('scissors', () => 0)).toBe('paper')
    expect(nextSound('scissors', () => 0.99)).toBe('glass')
    expect(nextSound('glass', () => 0)).toBe('scissors')
  })

  test('первый удар — любой из трёх', () => {
    expect(nextSound(null, () => 0)).toBe('scissors')
    expect(nextSound(null, () => 0.5)).toBe('paper')
    expect(nextSound(null, () => 0.999)).toBe('glass')
  })

  test('все три звука встречаются', () => {
    const seen = new Set()
    let last = null
    for (let i = 0; i < 100; i++) {
      last = nextSound(last)
      seen.add(last)
    }
    expect(seen.size).toBe(3)
  })

  test('случайное число 1 не выходит за список', () => {
    expect(SAMPLER_IDS).toContain(nextSound('paper', () => 1))
  })
})
