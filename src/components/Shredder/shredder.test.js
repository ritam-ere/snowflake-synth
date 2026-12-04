import { expect, test } from 'bun:test'

import { STAGGER_MS, shredQueue, tearPlan } from './shredder.js'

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

test('узкая карточка рвётся на 3 полоски, широкая — на 4', () => {
  expect(tearPlan(142, 112).length).toBe(3)
  expect(tearPlan(264, 200).length).toBe(4)
})

// Точки многоугольника clip-path как пары чисел
const points = (polygon) =>
  polygon
    .slice('polygon('.length, -1)
    .split(', ')
    .map((p) => p.split(' ').map(parseFloat))

test('соседние полоски сходятся по одной и той же линии разрыва', () => {
  const height = 200
  const strips = tearPlan(264, height)
  // Точек на линии разрыва: от −20 до высоты +20 с шагом 9
  const cut = Math.ceil((height + 40) / 9) + 1
  strips.slice(1).forEach((strip, i) => {
    // Многоугольник идёт по часовой: правый край сверху вниз, левый
    // снизу вверх
    const prevRight = points(strips[i].polygon).slice(0, cut)
    const nextLeft = points(strip.polygon).slice(-cut).reverse()
    expect(nextLeft).toEqual(prevRight)
  })
})

test('крайние полоски летят в стороны, все исчезают вниз', () => {
  const strips = tearPlan(264, 200)
  expect(strips[0].drift).toBeLessThan(0)
  expect(strips.at(-1).drift).toBeGreaterThan(0)
  strips.forEach((strip) => {
    expect(Math.abs(strip.drift)).toBeLessThanOrEqual(26)
    expect(strip.fall).toBeGreaterThan(0)
    expect(strip.turn).not.toBe(0)
  })
})
