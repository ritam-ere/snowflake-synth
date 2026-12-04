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

// Засечки шкалы: каждые 5 BPM (20 px), на десятках — длинные. Реже,
// чем BPM, чтобы шкала не рябила; толщина — как у линий интерфейса
export const TICK_EVERY = 5

export function ticks() {
  const list = []
  for (let bpm = TEMPO.min; bpm <= TEMPO.max; bpm += TICK_EVERY) {
    const size = bpm % 10 === 0 ? 'long' : 'short'
    list.push({ bpm, x: tickX(bpm), size })
  }
  return list
}

// Линейку тянут под неподвижной риской: потянули влево — под риску
// приехали засечки правее, темп вырос. Засечка идёт ровно за пальцем
export function tempoFromDrag(startTempo, dx) {
  return clampTempo(startTempo - dx / TICK_PX)
}
