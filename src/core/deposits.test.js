import { expect, test } from 'bun:test'

import {
  DEPOSIT_CHANCE,
  MAX_PER_TARGET,
  pickSpot,
  pickTarget,
  spillPath
} from './deposits.js'

function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

test('на панели не больше шести кружков', () => {
  expect(MAX_PER_TARGET).toBe(6)
  const targets = [
    { key: 'node:n1', count: 6 },
    { key: 'node:n2', count: 2 }
  ]
  const rand = seeded(4)
  for (let i = 0; i < 50; i++) {
    expect(pickTarget(targets, 'lead', rand)).toBe('node:n2')
  }
  expect(pickTarget([{ key: 'node:n1', count: 6 }], 'lead')).toBe(null)
})

test('на плашку голоса не падает кружок того же голоса', () => {
  const targets = [
    { key: 'voice:lead', voice: 'lead', count: 0 },
    { key: 'voice:bass', voice: 'bass', count: 0 }
  ]
  const rand = seeded(9)
  for (let i = 0; i < 50; i++) {
    expect(pickTarget(targets, 'lead', rand)).toBe('voice:bass')
  }
})

test('кружок ложится внутри панели, не у краёв', () => {
  const rand = seeded(2)
  for (let i = 0; i < 200; i++) {
    const { x, y, r } = pickSpot(240, 112, [], rand)
    expect(x - r).toBeGreaterThanOrEqual(14)
    expect(x + r).toBeLessThanOrEqual(240 - 14)
    expect(y - r).toBeGreaterThanOrEqual(14)
    expect(y + r).toBeLessThanOrEqual(112 - 14)
  }
})

test('кружок по возможности не ложится на соседа', () => {
  const rand = seeded(7)
  const existing = []
  for (let i = 0; i < 6; i++) existing.push(pickSpot(240, 160, existing, rand))
  existing.forEach((a, i) =>
    existing.slice(i + 1).forEach((b) => {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(
        a.r + b.r - 0.001
      )
    })
  )
})

test('оседает редко: примерно одна нота из пятнадцати', () => {
  expect(DEPOSIT_CHANCE).toBeGreaterThan(0.03)
  expect(DEPOSIT_CHANCE).toBeLessThan(0.1)
})

test('ссыпаясь, кружок падает вниз', () => {
  const rand = seeded(3)
  for (let i = 0; i < 20; i++) {
    const { dx, dy } = spillPath(rand)
    expect(dy).toBeGreaterThan(0)
    expect(Math.abs(dx)).toBeLessThanOrEqual(20)
  }
})
