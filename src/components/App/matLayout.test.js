import { describe, expect, test } from 'bun:test'

import { CELL, LAYOUT, LINE, columnsFor, matLayout, snap } from './matLayout.js'

describe('Поле — целое число клеток', () => {
  test('размер поля = клетки × размер клетки + толщина линии', () => {
    const { cols, rows, width, height } = matLayout(1280, 832, true)
    expect(width).toBe(cols * CELL + LINE)
    expect(height).toBe(rows * CELL + LINE)
  })

  test('лишнее меньше клетки и не отрицательное', () => {
    for (let w = 1024; w <= 1920; w += 7) {
      for (const open of [true, false]) {
        const { snapX, snapY } = matLayout(w, 900, open)
        expect(snapX).toBeGreaterThanOrEqual(0)
        expect(snapX).toBeLessThan(CELL)
        expect(snapY).toBeGreaterThanOrEqual(0)
        expect(snapY).toBeLessThan(CELL)
      }
    }
  })

  test('поле + лишнее = всё доступное место', () => {
    const w = 1280
    const { width, snapX } = matLayout(w, 832, true)
    expect(width + snapX).toBe(
      w - 2 * LAYOUT.pad - LAYOUT.panelOpen - LAYOUT.gapMain
    )
  })

  test('свёрнутая панель — поле шире', () => {
    const open = matLayout(1280, 832, true)
    const closed = matLayout(1280, 832, false)
    expect(closed.cols).toBeGreaterThan(open.cols)
    expect(closed.rows).toBe(open.rows)
  })

  test('окно меньше минимума считается как минимум', () => {
    expect(matLayout(600, 400, true)).toEqual(
      matLayout(LAYOUT.minWidth, LAYOUT.minHeight, true)
    )
  })

  test('другой размер клетки и толщина линии', () => {
    const { width } = matLayout(1280, 832, true, 40, 2)
    expect((width - 2) % 40).toBe(0)
  })

  test('snap: ровно помещается — лишнего нет', () => {
    expect(snap(CELL * 10 + LINE)).toEqual({
      cells: 10,
      used: CELL * 10 + LINE,
      extra: 0
    })
    expect(snap(CELL * 10 + LINE + CELL - 1).extra).toBe(CELL - 1)
  })
})

describe('Сколько колонок карточек помещается', () => {
  test('1280: с раскрытой панелью 4, со свёрнутой 5', () => {
    expect(columnsFor(matLayout(1280, 832, true).cols)).toBe(4)
    expect(columnsFor(matLayout(1280, 832, false).cols)).toBe(5)
  })

  test('1024 с раскрытой панелью — 3', () => {
    expect(columnsFor(matLayout(1024, 768, true).cols)).toBe(3)
  })

  test('колонки помещаются в поле с отступом слева', () => {
    for (let w = 1024; w <= 2560; w += 37) {
      const { cols } = matLayout(w, 900, true)
      const n = columnsFor(cols)
      expect(1 + n * 5 + (n - 1)).toBeLessThanOrEqual(cols)
    }
  })

  test('не больше шести и не меньше одной', () => {
    expect(columnsFor(200)).toBe(6)
    expect(columnsFor(2)).toBe(1)
  })
})
