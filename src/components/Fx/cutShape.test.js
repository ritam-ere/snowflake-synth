import { describe, expect, test } from 'bun:test'

import { cutRadii } from './cutShape.js'

const sorted = (r) => [r.tl, r.tr, r.br, r.bl].sort((a, b) => a - b)

describe('Вырезанная карточка', () => {
  test('форма постоянная: один номер — одни и те же углы', () => {
    expect(cutRadii('n1', 168)).toEqual(cutRadii('n1', 168))
  })

  test('у разных карточек — разные формы', () => {
    const shapes = new Set()
    for (let i = 1; i <= 12; i++) {
      shapes.add(JSON.stringify(cutRadii(`n${i}`, 168)))
    }
    expect(shapes.size).toBeGreaterThan(8)
  })

  test('один крупный, один средний, два маленьких', () => {
    for (let i = 1; i <= 50; i++) {
      const [s1, s2, m, l] = sorted(cutRadii(`n${i}`, 269))
      expect(s1).toBeGreaterThanOrEqual(6)
      expect(s2).toBeLessThanOrEqual(14)
      expect(m).toBeGreaterThanOrEqual(20)
      expect(m).toBeLessThanOrEqual(30)
      expect(l).toBeGreaterThanOrEqual(40)
      expect(l).toBeLessThanOrEqual(64)
    }
  })

  test('крупный угол не больше 40% высоты низкой карточки', () => {
    for (let i = 1; i <= 50; i++) {
      const r = cutRadii(`n${i}`, 112)
      Object.values(r).forEach((v) => expect(v).toBeLessThanOrEqual(44))
    }
  })

  test('крупный угол встречается в каждом из четырёх углов', () => {
    const where = new Set()
    for (let i = 1; i <= 40; i++) {
      const r = cutRadii(`n${i}`, 269)
      const big = Object.entries(r).sort((a, b) => b[1] - a[1])[0][0]
      where.add(big)
    }
    expect(where.size).toBe(4)
  })
})
