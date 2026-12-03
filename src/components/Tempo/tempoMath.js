// Геометрия линейки темпа (задача 1.2). Чистые функции — их проверяют тесты.

import { TEMPO, clampTempo } from '../../core/tempo.js'

// Расстояние между соседними засечками: 1 BPM = 4 px
export const TICK_PX = 4

// Ширина всей шкалы 60–140
export const SCALE_W = (TEMPO.max - TEMPO.min) * TICK_PX

// Где на шкале стоит засечка темпа (от левого края шкалы)
export function tickX(bpm) {
  return (bpm - TEMPO.min) * TICK_PX
}

// Засечки шкалы: каждые 10 BPM — длинная, каждые 5 — средняя
export function ticks() {
  const list = []
  for (let bpm = TEMPO.min; bpm <= TEMPO.max; bpm++) {
    const size = bpm % 10 === 0 ? 'long' : bpm % 5 === 0 ? 'mid' : 'short'
    list.push({ bpm, x: tickX(bpm), size })
  }
  return list
}

// Линейку тянут под неподвижной риской: потянули влево — под риску
// приехали засечки правее, темп вырос. Засечка идёт ровно за пальцем
export function tempoFromDrag(startTempo, dx) {
  return clampTempo(startTempo - dx / TICK_PX)
}
