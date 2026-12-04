import { expect, test } from 'bun:test'

import {
  DEPOSIT_CHANCE,
  MAX_PER_TARGET,
  pickSpot,
  pickTarget
} from './deposits.js'

function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

test('на плашке не больше шести кружков', () => {
  expect(MAX_PER_TARGET).toBe(6)
  const targets = [
    { key: 'voice:bass', voice: 'bass', count: 6 },
    { key: 'voice:extra', voice: 'extra', count: 2 }
  ]
  const rand = seeded(4)
  for (let i = 0; i < 50; i++) {
    expect(pickTarget(targets, 'lead', rand)).toBe('voice:extra')
  }
})

test('у поля свой предел', () => {
  const targets = [{ key: 'field', count: 4, max: 4 }]
  expect(pickTarget(targets, 'lead')).toBe(null)
  expect(pickTarget([{ key: 'field', count: 3, max: 4 }], 'lead')).toBe('field')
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

test('кружок ложится внутри поверхности, не у краёв', () => {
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

test('на поле кружок ложится мимо карточек', () => {
  const rand = seeded(5)
  // Карточка занимает левую половину поля
  const card = { left: 0, top: 0, right: 500, bottom: 600 }
  for (let i = 0; i < 100; i++) {
    const spot = pickSpot(1000, 600, [], rand, [card])
    expect(spot.x - spot.r).toBeGreaterThan(500)
  }
})

test('если места нет — кружок не падает', () => {
  const all = { left: 0, top: 0, right: 300, bottom: 300 }
  expect(pickSpot(300, 300, [], seeded(1), [all])).toBe(null)
})

test('оседает редко: примерно одна нота из пятнадцати', () => {
  expect(DEPOSIT_CHANCE).toBeGreaterThan(0.03)
  expect(DEPOSIT_CHANCE).toBeLessThan(0.1)
})
