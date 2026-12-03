import React, { useEffect, useRef, useState } from 'react'

import { linkPath } from './linkPath.js'

// Линии цепочек эффект → эффект (задача 2.3) в режиме связей: цветом
// открытого голоса, только по цепочкам, через которые он проходит. Идут
// от выхода карточки (справа внизу) к белой точке входа у карточки-цели.
//
// Как и LinkLines, координаты читаются из DOM на каждом кадре, поэтому
// линии не отстают при прокрутке поля, перетаскивании нод и ресайзе.
// Если один из концов прокручен за край поля, линия не рисуется.

function measure(chains) {
  const space = document.querySelector('.NodeSpace-columns')
  if (!space) return []
  const view = space.getBoundingClientRect()
  const inside = (p) => p.y >= view.top && p.y <= view.bottom

  return chains
    .map(({ from, to }) => {
      const outlet = document.querySelector(`[data-outlet="${from}"]`)
      const inlet = document.querySelector(`[data-inlet="${from}>${to}"]`)
      if (!outlet || !inlet) return null

      const o = outlet.getBoundingClientRect()
      const i = inlet.getBoundingClientRect()
      const start = { x: o.left + o.width / 2, y: o.top + o.height / 2 }
      const end = { x: i.left + i.width / 2, y: i.top + i.height / 2 }
      if (!inside(start) || !inside(end)) return null

      return { key: `${from}>${to}`, d: linkPath(start, end) }
    })
    .filter(Boolean)
}

export default function ChainLines({ chains }) {
  const [lines, setLines] = useState([])
  const last = useRef('')
  const latest = useRef(chains)
  latest.current = chains

  useEffect(() => {
    let frame

    function tick() {
      const next = measure(latest.current)
      const key = next.map((line) => line.d).join('|')
      if (key !== last.current) {
        last.current = key
        setLines(next)
      }
      frame = requestAnimationFrame(tick)
    }

    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <g className="ChainLines">
      {lines.map((line) => (
        <path key={line.key} className="LinkLayer-curve is-line" d={line.d} />
      ))}
    </g>
  )
}
