import { describe, expect, test } from 'bun:test'

import {
  delayGains,
  distortionAmount,
  reverbRoomSize,
  combFeedbacks,
  COMB_DELAYS,
  mixGains,
  tailSeconds
} from './mapping.js'

describe('перевод параметров', () => {
  test('Decay 0–1 → roomSize 0.2–0.93, не до бесконечного хвоста', () => {
    expect(reverbRoomSize(0)).toBeCloseTo(0.2)
    expect(reverbRoomSize(1)).toBeCloseTo(0.93)
    expect(reverbRoomSize(1)).toBeLessThan(0.95)
  })

  test('Drive 0–1 → distortion 0.05–0.8', () => {
    expect(distortionAmount(0)).toBeCloseTo(0.05)
    expect(distortionAmount(1)).toBeCloseTo(0.8)
  })

  test('Mix 0 — только чистый звук, Mix 1 — только обработанный', () => {
    expect(mixGains(0).dry).toBeCloseTo(1)
    expect(mixGains(0).wet).toBeCloseTo(0)
    expect(mixGains(1).dry).toBeCloseTo(0)
    expect(mixGains(1).wet).toBeCloseTo(1)
  })

  test('Mix растёт — обработки больше, чистого меньше', () => {
    expect(mixGains(0.6).wet).toBeGreaterThan(mixGains(0.4).wet)
    expect(mixGains(0.6).dry).toBeLessThan(mixGains(0.4).dry)
  })

  test('на середине мощность не проседает', () => {
    const { dry, wet } = mixGains(0.5)
    expect(dry * dry + wet * wet).toBeCloseTo(1)
  })
})

describe('Delay L/R', () => {
  test('Ping-Pong: вход слева, эхо перекрёстно, линии по своим ушам', () => {
    const g = delayGains(0.35, true)
    expect([g.inL, g.inR]).toEqual([1, 0])
    expect([g.LL, g.RR, g.LR, g.RL]).toEqual([0, 0, 0.35, 0.35])
    expect([g.outLL, g.outLR, g.outRL, g.outRR]).toEqual([1, 0, 0, 1])
  })

  test('без Ping-Pong: линии повторяют сами себя, эхо в обоих ушах', () => {
    const g = delayGains(0.5, false)
    expect([g.inL, g.inR]).toEqual([1, 1])
    expect([g.LL, g.RR, g.LR, g.RL]).toEqual([0.5, 0.5, 0, 0])
    expect(g.outLL).toBeCloseTo(g.outLR)
    expect(g.outRL).toBeCloseTo(g.outRR)
  })

  test('обратная связь не больше 85% — эхо затухает', () => {
    const gains = delayGains(0.85, true)
    expect(Math.max(gains.LL, gains.RR, gains.LR, gains.RL)).toBeLessThan(1)
  })
})

describe('хвост после отключения', () => {
  test('дилей ждёт дольше при большой обратной связи', () => {
    const short = tailSeconds('delay', { feedback: 0.1 })
    const long = tailSeconds('delay', { feedback: 0.85 })
    expect(long).toBeGreaterThan(short)
    expect(long).toBeLessThanOrEqual(16)
  })

  test('при медленном темпе эхо дольше: хвост ждёт его целиком', () => {
    // Feedback 0.1: эхо затихает за 3 повтора; самое длинное время — 1/2
    const settings = { feedback: 0.1, timeL: '2n', timeR: '4n' }
    // 3 повтора по 2 с при 60 BPM + запас 0.5 с
    expect(tailSeconds('delay', settings, 60)).toBeCloseTo(6.5)
    // 3 повтора по 0.857 с при 140 BPM
    expect(tailSeconds('delay', settings, 140)).toBeCloseTo(3.07, 1)
  })

  test('реверберация зависит от Decay, остальные — коротко', () => {
    expect(tailSeconds('reverb', { decay: 1 })).toBe(4)
    expect(tailSeconds('chorus', {})).toBe(0.5)
  })
})

describe('гребёнки reverb', () => {
  test('задержки — как в JCReverb, от 64 до 90 мс', () => {
    expect(COMB_DELAYS[0]).toBeCloseTo(0.06748)
    expect(Math.min(...COMB_DELAYS)).toBeGreaterThan(0.06)
    expect(Math.max(...COMB_DELAYS)).toBeLessThan(0.091)
  })

  test('обратная связь растёт с Room Size и всегда меньше 1', () => {
    const small = combFeedbacks(reverbRoomSize(0))
    const large = combFeedbacks(reverbRoomSize(1))
    small.forEach((fb, i) => expect(large[i]).toBeGreaterThan(fb))
    large.forEach((fb) => expect(fb).toBeLessThan(1))
    small.forEach((fb) => expect(fb).toBeGreaterThan(0))
  })
})
