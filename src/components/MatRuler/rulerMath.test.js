import { describe, expect, test } from 'bun:test'

import { TICK, rulerMarks } from './rulerMath.js'

// Панель 324 × 806, поле начинается на 168 px ниже верха панели и
// занимает 22 клетки по 28 px с линией 2 px
const GRID = { top: 168, rows: 22, cell: 28, line: 2 }

describe('Разметка левой панели', () => {
  test('засечки стоят на линиях сетки поля', () => {
    const { ticks } = rulerMarks(324, 806, GRID)
    ticks.forEach((t) => {
      expect((t.y - GRID.top - GRID.line / 2) % GRID.cell).toBeCloseTo(0)
    })
  })

  test('сетка продолжается вверх над полем с тем же шагом', () => {
    const left = rulerMarks(324, 806, GRID).ticks.filter((t) => t.x1 === 0)
    const ys = left.map((t) => t.y)
    expect(Math.min(...ys)).toBeLessThan(GRID.top)
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBe(28)
  })

  test('на нижней линии поля — длинная с «1», выше — короткая, потом «2»', () => {
    const { ticks, numbers } = rulerMarks(324, 806, GRID)
    const left = ticks.filter((t) => t.x1 === 0)
    const bottom = left.at(-1)
    expect(bottom.y).toBe(GRID.top + GRID.rows * GRID.cell + GRID.line / 2)
    expect(left.slice(-3).map((t) => t.size)).toEqual(['long', 'short', 'long'])
    expect(bottom.x2).toBe(TICK.long)
    expect(numbers[numbers.length - 1].value).toBe(1)
    expect(numbers[numbers.length - 2].value).toBe(2)
  })

  test('при толщине 2 px середина линии — целый пиксель, линия чёткая', () => {
    rulerMarks(324, 806, GRID).ticks.forEach((t) => {
      expect(Number.isInteger(t.y)).toBe(true)
    })
  })

  test('засечки не выходят за панель, и на свёрнутой тоже', () => {
    rulerMarks(80, 806, GRID).ticks.forEach((t) => {
      expect(t.y).toBeGreaterThan(0)
      expect(t.y).toBeLessThanOrEqual(806)
      expect(t.x2).toBeLessThanOrEqual(80)
    })
  })

  test('диагонали 45° и 60° из нижнего правого угла, внутри панели', () => {
    const { diagonals } = rulerMarks(324, 806, GRID)
    expect(diagonals.map((d) => d.angle)).toEqual([45, 60])
    diagonals.forEach((d) => {
      expect(d.x2).toBeGreaterThanOrEqual(0)
      expect(d.y2).toBeGreaterThanOrEqual(0)
      const slope = (d.y1 - d.y2) / (d.x1 - d.x2)
      expect(slope).toBeCloseTo(Math.tan((d.angle * Math.PI) / 180))
    })
  })

  test('на свёрнутой панели подписей углов нет', () => {
    rulerMarks(80, 806, GRID).diagonals.forEach((d) =>
      expect(d.label).toBeNull()
    )
    rulerMarks(324, 806, GRID).diagonals.forEach((d) =>
      expect(d.label).not.toBeNull()
    )
  })

  test('нижняя линия на рамке панели: засечки нет, «1» есть', () => {
    // Панель кончается ровно на нижней линии поля
    const height = GRID.top + GRID.rows * GRID.cell
    const { ticks, numbers } = rulerMarks(324, height, GRID)
    expect(Math.max(...ticks.map((t) => t.y))).toBeLessThan(height)
    expect(numbers.at(-1).value).toBe(1)
    expect(numbers.at(-1).y).toBeLessThan(height)
  })

  test('другой размер клетки', () => {
    const grid = { top: 168, rows: 15, cell: 40, line: 2 }
    const left = rulerMarks(324, 806, grid).ticks.filter((t) => t.x1 === 0)
    expect(left[1].y - left[0].y).toBe(40)
  })

  test('пока сетка не измерена — разметки нет', () => {
    expect(rulerMarks(0, 0, GRID)).toEqual({
      ticks: [],
      numbers: [],
      diagonals: [],
      lines: { rows: [], columns: [] }
    })
    expect(rulerMarks(324, 806, null).ticks).toEqual([])
  })

  test('крупная сетка: горизонтали на линиях с цифрами', () => {
    const { lines, numbers } = rulerMarks(324, 806, GRID)
    expect(lines.rows.length).toBeGreaterThan(5)
    lines.rows.forEach((y) => {
      expect(numbers.some((n) => n.y === y - 7)).toBe(true)
    })
  })

  test('крупная сетка: на рамке панели линии нет', () => {
    // Панель кончается ровно на нижней линии поля
    const height = GRID.top + GRID.rows * GRID.cell
    const { rows } = rulerMarks(324, height, GRID).lines
    expect(Math.max(...rows)).toBeLessThan(height - GRID.line)
  })

  test('крупная сетка: вертикали продолжают сетку поля, шаг — две клетки', () => {
    // Поле начинается на 12 px правее панели
    const grid = { ...GRID, left: 336 }
    const { columns } = rulerMarks(324, 806, grid).lines
    expect(columns.length).toBeGreaterThan(3)
    columns.forEach((x, i) => {
      expect((grid.left + grid.line / 2 - x) % (grid.cell * 2)).toBeCloseTo(0)
      expect(x).toBeGreaterThanOrEqual(grid.line)
      expect(x).toBeLessThanOrEqual(324 - grid.line)
      if (i > 0) expect(x - columns[i - 1]).toBe(grid.cell * 2)
    })
  })
})
