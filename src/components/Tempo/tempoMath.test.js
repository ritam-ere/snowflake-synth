import { describe, expect, test } from 'bun:test'

import { SCALE_W, TICK_PX, tempoFromDrag, tickX, ticks } from './tempoMath.js'

describe('Шкала линейки темпа', () => {
  test('засечка через каждые 5 BPM от 60 до 140', () => {
    const list = ticks()
    expect(list).toHaveLength(17)
    expect(list[0]).toEqual({ bpm: 60, x: 0, size: 'long' })
    expect(list.at(-1)).toEqual({ bpm: 140, x: SCALE_W, size: 'long' })
  })

  test('длинные засечки на десятках, короткие на пятёрках', () => {
    const size = (bpm) => ticks().find((t) => t.bpm === bpm)?.size
    expect(size(80)).toBe('long')
    expect(size(85)).toBe('short')
    expect(size(81)).toBeUndefined()
  })

  test('80 BPM — на 80 px от начала шкалы', () => {
    expect(tickX(80)).toBe(20 * TICK_PX)
  })
})

describe('Перетаскивание линейки', () => {
  test('потянули влево — темп растёт, вправо — падает', () => {
    expect(tempoFromDrag(80, -40)).toBe(90)
    expect(tempoFromDrag(80, 40)).toBe(70)
  })

  test('сдвиг меньше половины засечки темп не меняет', () => {
    expect(tempoFromDrag(80, 1)).toBe(80)
    expect(tempoFromDrag(80, -1)).toBe(80)
  })

  test('шкала упирается в 60 и 140', () => {
    expect(tempoFromDrag(80, 1000)).toBe(60)
    expect(tempoFromDrag(80, -1000)).toBe(140)
  })
})
