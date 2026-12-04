import { expect, test } from 'bun:test'

import {
  FRICTION,
  MARGIN,
  MAX_PIECES,
  blow,
  burst,
  burstPoint,
  burstSize,
  cutAt,
  cutEnds,
  cutLine,
  gustDelay,
  isGone,
  loopIndex,
  overflow,
  push,
  restPoint,
  split,
  step
} from './confetti.js'

// Повторяемый «случайный» генератор
function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

test('нота даёт от 3 до 6 бумажек, громкая — больше', () => {
  expect(burstSize(0)).toBe(3)
  expect(burstSize(1)).toBe(6)
  expect(burstSize(2)).toBe(6)
  expect(burstSize(0.5)).toBeGreaterThan(3)
  expect(burstSize(undefined)).toBeGreaterThanOrEqual(3)
})

test('точка вспышки — на столе, не у края', () => {
  const rand = seeded(3)
  for (let i = 0; i < 200; i++) {
    const { x, y } = burstPoint(300, 800, rand)
    expect(x).toBeGreaterThanOrEqual(MARGIN)
    expect(x).toBeLessThanOrEqual(300 - MARGIN)
    expect(y).toBeGreaterThanOrEqual(MARGIN)
    expect(y).toBeLessThanOrEqual(800 - MARGIN)
  }
})

test('вспышка разлетается во все стороны', () => {
  const pieces = burst(100, 100, 6, 3, seeded(5))
  expect(pieces.length).toBe(6)
  const sum = pieces.reduce(
    (acc, p) => ({ x: acc.x + p.vx, y: acc.y + p.vy }),
    { x: 0, y: 0 }
  )
  // Скорости почти гасят друг друга — нет общего сноса в одну сторону
  const average = Math.hypot(sum.x, sum.y) / pieces.length
  expect(average).toBeLessThan(150)
  pieces.forEach((p) => {
    expect(p.shade).toBeGreaterThanOrEqual(0)
    expect(p.shade).toBeLessThan(3)
  })
})

test('трение останавливает кружок примерно там, где обещает restPoint', () => {
  const [piece] = burst(150, 400, 1, 1, seeded(7))
  const target = restPoint(piece)
  for (let i = 0; i < 300; i++) step(piece, 1 / 60, 300, 800)
  expect(piece.vx).toBe(0)
  expect(piece.vy).toBe(0)
  expect(Math.abs(piece.x - target.x)).toBeLessThan(3)
  expect(Math.abs(piece.y - target.y)).toBeLessThan(3)
})

test('борта стола не выпускают кружок', () => {
  const piece = { x: 5, y: 5, vx: -500, vy: -500, r: 4, gust: null }
  for (let i = 0; i < 120; i++) step(piece, 1 / 60, 300, 800)
  expect(piece.x).toBeGreaterThanOrEqual(4)
  expect(piece.y).toBeGreaterThanOrEqual(4)
})

test('курсор толкает от себя, а далёкие кружки не трогает', () => {
  const near = { x: 110, y: 100, vx: 0, vy: 0, r: 3 }
  push(near, { x: 100, y: 100 }, 1 / 60)
  expect(near.vx).toBeGreaterThan(0)
  expect(near.vy).toBe(0)

  const far = { x: 300, y: 100, vx: 0, vy: 0, r: 3 }
  push(far, { x: 100, y: 100 }, 1 / 60)
  expect(far.vx).toBe(0)
})

test('порыв уносит кружок за край, нижние срываются первыми', () => {
  const piece = { x: 150, y: 400, vx: 0, vy: 0, r: 4, gust: null }
  blow(piece, seeded(2))
  let t = 0
  while (!isGone(piece, 300, 800) && t < 3) {
    step(piece, 1 / 60, 300, 800)
    t += 1 / 60
  }
  expect(isGone(piece, 300, 800)).toBe(true)

  expect(gustDelay({ y: 790 }, 800)).toBeLessThan(gustDelay({ y: 10 }, 800))
})

test('лишние кружки — сверх лимита', () => {
  expect(overflow(10)).toBe(0)
  expect(overflow(MAX_PIECES + 5)).toBe(5)
})

test('номер круга мелодии меняется на границе круга', () => {
  expect(loopIndex(null, 16)).toBe(null)
  expect(loopIndex(15.9, 16)).toBe(0)
  expect(loopIndex(16, 16)).toBe(1)
  expect(loopIndex(33, 16)).toBe(2)
})

test('путь при трении — скорость, делённая на трение', () => {
  const piece = { x: 0, y: 0, vx: FRICTION * 50, vy: 0 }
  expect(restPoint(piece).x).toBeCloseTo(50)
})

test('разрез проходит через весь стол', () => {
  const rand = seeded(11)
  for (let i = 0; i < 50; i++) {
    const line = cutLine(300, 800, rand)
    const { x1, y1, x2, y2 } = cutEnds(line)
    // Оба конца — за пределами стола
    const outside = (x, y) => x < 0 || x > 300 || y < 0 || y > 800
    expect(outside(x1, y1)).toBe(true)
    expect(outside(x2, y2)).toBe(true)
  }
})

test('разрез задевает кружки на линии и не трогает остальные', () => {
  const line = { x: 100, y: 100, angle: 0, length: 400 }
  const on = { x: 150, y: 103, r: 5, vx: 0, vy: 0 }
  const off = { x: 150, y: 110, r: 5, vx: 0, vy: 0 }
  expect(cutAt(on, line)).toBeCloseTo(0.625)
  expect(cutAt(off, line)).toBe(null)
  // Ближе к началу разреза — задевает раньше
  expect(cutAt({ ...on, x: 0 }, line)).toBeLessThan(cutAt(on, line))
})

test('кружок распадается на две половинки, они разъезжаются от линии', () => {
  const line = { x: 0, y: 0, angle: 0, length: 400 }
  const piece = { x: 50, y: 0, r: 6, vx: 0, vy: 0, shade: 1, voice: 'lead' }
  const halves = split(piece, line, seeded(3))
  expect(halves.length).toBe(2)
  const [a, b] = halves
  expect(a.half && b.half).toBe(true)
  expect(Math.sign(a.vy)).toBe(-Math.sign(b.vy))
  expect(Math.abs(a.angle - b.angle)).toBeCloseTo(Math.PI)
  expect(a.r).toBe(6)
  expect(a.voice).toBe('lead')
  // Половинку второй раз не режут
  expect(cutAt(a, line)).toBe(null)
})

test('половинка поворачивается и останавливается', () => {
  const [half] = split(
    { x: 150, y: 400, r: 6, vx: 0, vy: 0 },
    { x: 150, y: 400, angle: 0, length: 400 },
    seeded(4)
  )
  const start = half.angle
  for (let i = 0; i < 300; i++) step(half, 1 / 60, 300, 800)
  expect(half.angle).not.toBe(start)
  expect(half.spin).toBe(0)
  expect(half.vx).toBe(0)
  expect(half.vy).toBe(0)
})
