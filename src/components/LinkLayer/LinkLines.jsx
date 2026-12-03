import React from 'react'

import Ribbon from './Ribbon.jsx'
import useRibbons from './useRibbons.js'

// Режим связей (задача 4.4): пока плашка голоса открыта, от её точки
// идут ленты ко всем лампочкам этого голоса на нодах (задача 5.6).
// Если лампочка прокручена за край поля нод, лента не рисуется.

function measure(voice) {
  const tab = document.querySelector(`[data-voice-tab="${voice}"]`)
  const space = document.querySelector('.NodeSpace-columns')
  if (!tab || !space) return []

  const t = tab.getBoundingClientRect()
  const from = { x: t.left + t.width / 2, y: t.bottom }
  const view = space.getBoundingClientRect()

  return [...document.querySelectorAll(`[data-lamp="${voice}"]`)]
    .map((lamp, i) => {
      const r = lamp.getBoundingClientRect()
      const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      if (to.y < view.top || to.y > view.bottom) return null
      // Ключ — карточка: у каждой ленты своя пружина
      const node = lamp.closest('[data-node-id]')?.dataset.nodeId ?? i
      return { key: `${voice}>${node}`, from, to }
    })
    .filter(Boolean)
}

export default function LinkLines({ voice }) {
  const ribbons = useRibbons(() => measure(voice))

  return (
    <g className="LinkLines">
      {ribbons.map((ribbon) => (
        <Ribbon
          key={ribbon.key}
          from={ribbon.from}
          c1={ribbon.c1}
          c2={ribbon.c2}
          to={ribbon.to}
        />
      ))}
    </g>
  )
}
