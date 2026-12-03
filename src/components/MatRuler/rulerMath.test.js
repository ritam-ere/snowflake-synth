import { describe, expect, test } from 'bun:test'

import { CELL, TICK, rulerMarks } from './rulerMath.js'

describe('Разметка левой панели', () => {
  test('засечки через клетку 28 px по обоим краям', () => {
    const { ticks } = rulerMarks(324, 800)
    const left = ticks.filter((t) => t.x1 === 0)
    const right = ticks.filter((t) => t.x2 === 324)
    expect(left.length).toBe(right.length)
    expect(left[0].y - left[1].y).toBe(CELL)
  })

  test('длинная — каждые четыре клетки, средняя — каждые две', () => {
    const left = rulerMarks(324, 800).ticks.filter((t) => t.x1 === 0)
    expect(left.map((t) => t.size).slice(0, 5)).toEqual([
      'long',
      'short',
      'mid',
      'short',
      'long'
    ])
    expect(left[0].x2).toBe(TICK.long)
  })

  test('цифры у длинных засечек, снизу вверх с единицы', () => {
    const { numbers } = rulerMarks(324, 800)
    expect(numbers[0].value).toBe(1)
    expect(numbers[1].value).toBe(2)
    expect(numbers[1].y).toBeLessThan(numbers[0].y)
  })

  test('линии ложатся на полпикселя — чёткие толщиной 1 px', () => {
    rulerMarks(324, 777).ticks.forEach((t) => {
      expect(t.y % 1).toBeCloseTo(0.5)
    })
  })

  test('засечки не выходят за панель', () => {
    rulerMarks(80, 640).ticks.forEach((t) => {
      expect(t.y).toBeGreaterThan(0)
      expect(t.y).toBeLessThan(640)
      expect(t.x2).toBeLessThanOrEqual(80)
    })
  })

  test('диагонали 45° и 60° из нижнего правого угла, внутри панели', () => {
    const { diagonals } = rulerMarks(324, 800)
    expect(diagonals.map((d) => d.angle)).toEqual([45, 60])
    diagonals.forEach((d) => {
      expect(d.x2).toBeGreaterThanOrEqual(0)
      expect(d.y2).toBeGreaterThanOrEqual(0)
      const slope = (d.y1 - d.y2) / (d.x1 - d.x2)
      expect(slope).toBeCloseTo(Math.tan((d.angle * Math.PI) / 180))
    })
  })

  test('на свёрнутой панели подписей углов нет', () => {
    rulerMarks(80, 640).diagonals.forEach((d) => expect(d.label).toBeNull())
    rulerMarks(324, 640).diagonals.forEach((d) =>
      expect(d.label).not.toBeNull()
    )
  })

  test('пустая панель — пустая разметка', () => {
    expect(rulerMarks(0, 0)).toEqual({ ticks: [], numbers: [], diagonals: [] })
  })
})
