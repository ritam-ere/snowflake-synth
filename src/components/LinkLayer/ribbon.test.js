import { expect, test } from 'bun:test'

import {
  curvePath,
  isSettled,
  ribbonControls,
  stepSpring,
  strandPath
} from './ribbon.js'

test('прямо вниз лента не провисает', () => {
  const { c1, c2 } = ribbonControls({ x: 0, y: 0 }, { x: 0, y: 300 })
  expect(c1).toEqual({ x: 0, y: 150 })
  expect(c2).toEqual({ x: 0, y: 150 })
})

test('чем дальше концы по горизонтали, тем ниже провисание', () => {
  const near = ribbonControls({ x: 0, y: 0 }, { x: 100, y: 300 })
  const far = ribbonControls({ x: 0, y: 0 }, { x: 300, y: 300 })
  expect(near.c1.y).toBe(150 + 12)
  expect(far.c1.y).toBe(150 + 36)
})

test('провисание не больше 48 px и не выворачивает подход к цели', () => {
  const wide = ribbonControls({ x: 0, y: 0 }, { x: 2000, y: 600 })
  expect(wide.c1.y).toBe(300 + 48)
  // цель рядом по вертикали: dy = 40, провисание не больше 32
  const flat = ribbonControls({ x: 0, y: 0 }, { x: 1000, y: 10 })
  expect(flat.c2.y).toBe(10 - 40 + 32)
  expect(flat.c2.y).toBeLessThan(10)
})

test('путь начинается и кончается в концах ленты', () => {
  const from = { x: 10, y: 20 }
  const to = { x: 110, y: 320 }
  const { c1, c2 } = ribbonControls(from, to)
  const d = curvePath(from, c1, c2, to)
  expect(d.startsWith('M 10 20 C ')).toBe(true)
  expect(d.endsWith(', 110 320')).toBe(true)
})

test('прядь идёт параллельно ленте, сдвинутая поперёк', () => {
  // Горизонтальная прямая слева направо: прядь сдвинута по y
  const from = { x: 0, y: 0 }
  const to = { x: 90, y: 0 }
  const d = strandPath(from, { x: 30, y: 0 }, { x: 60, y: 0 }, to, 2)
  const points = d
    .slice(2)
    .split(' L ')
    .map((p) => p.split(' ').map(Number))
  expect(points[0]).toEqual([0, 2])
  expect(points.at(-1)).toEqual([90, 2])
  expect(points.every(([, y]) => y === 2)).toBe(true)

  // Вертикальная прямая сверху вниз: та же прядь сдвинута по x
  const down = strandPath(
    { x: 0, y: 0 },
    { x: 0, y: 30 },
    { x: 0, y: 60 },
    { x: 0, y: 90 },
    2
  )
  expect(down.startsWith('M -2 0 L ')).toBe(true)
})

test('пружина перелетает цель и успокаивается на ней', () => {
  let position = 0
  let velocity = 0
  let overshoot = false
  for (let i = 0; i < 240; i++) {
    ;({ position, velocity } = stepSpring(position, velocity, 100, 1 / 60))
    if (position > 100.5) overshoot = true
  }
  expect(overshoot).toBe(true)
  expect(isSettled(position, velocity, 100)).toBe(true)
})

test('длинный кадр не раскачивает пружину', () => {
  const { position } = stepSpring(0, 0, 100, 5)
  expect(position).toBeLessThan(100)
})
