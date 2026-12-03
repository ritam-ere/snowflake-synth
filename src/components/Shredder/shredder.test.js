import { expect, test } from 'bun:test'

import { STAGGER_MS, shredQueue, stripPlan } from './shredder.js'

test('по очереди: по рядам сверху вниз, в ряду слева направо', () => {
  const columns = [['a', 'd'], ['b'], ['c', 'e', 'f']]
  const queue = shredQueue(columns, ['a', 'b', 'c', 'd', 'e', 'f'])
  expect(queue.map((q) => q.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  expect(queue.map((q) => q.delay)).toEqual(
    [0, 1, 2, 3, 4, 5].map((i) => i * STAGGER_MS)
  )
})

test('только выбранные и без пустых пауз между ними', () => {
  const columns = [['a', 'd'], ['b'], ['c', 'e']]
  const queue = shredQueue(columns, ['e', 'a'])
  expect(queue).toEqual([
    { id: 'a', delay: 0 },
    { id: 'e', delay: STAGGER_MS }
  ])
})

test('полоски покрывают карточку целиком, их не меньше шести', () => {
  const strips = stripPlan(264)
  expect(strips.length).toBe(12)
  expect(strips[0].left).toBe(0)
  const last = strips.at(-1)
  expect(last.left + last.width).toBeCloseTo(264)

  expect(stripPlan(60).length).toBe(6)
})

test('соседние полоски расходятся в разные стороны', () => {
  const strips = stripPlan(200)
  strips.slice(1).forEach((strip, i) => {
    expect(Math.sign(strip.drift)).toBe(-Math.sign(strips[i].drift))
  })
  strips.forEach((strip) => {
    expect(Math.abs(strip.drift)).toBeLessThanOrEqual(9)
    expect(Math.abs(strip.turn)).toBeLessThanOrEqual(9)
  })
})
