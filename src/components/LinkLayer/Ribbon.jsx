import React from 'react'

import { curvePath, strandPath } from './ribbon.js'

// Протяжка-серпантин (задача 5.6): бумажная лента цвета голоса, по ней
// бегут косые полоски туда, куда идёт звук.
//
// Косые полоски собраны из четырёх тонких «прядей» поперёк ленты: у
// каждой пряди пунктир, и у соседних прядей он сдвинут на шаг — вместе
// штрихи складываются в наклонные полосы. Бег полосок — CSS-анимация
// пунктира, скорость задаёт темп (--ribbon-period в LinkLayer).

const STRANDS = [-2.25, -0.75, 0.75, 2.25]

export default function Ribbon({ from, c1, c2, to }) {
  return (
    <g className="Ribbon">
      <path className="Ribbon-base" d={curvePath(from, c1, c2, to)} />
      {STRANDS.map((shift, i) => (
        <path
          key={i}
          className="Ribbon-stripe"
          style={{ '--strand': i }}
          d={strandPath(from, c1, c2, to, shift)}
        />
      ))}
    </g>
  )
}
