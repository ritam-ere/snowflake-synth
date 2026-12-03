import React from 'react'

import Ribbon from './Ribbon.jsx'
import useRibbons from './useRibbons.js'

// Ленты цепочек эффект → эффект (задачи 2.3, 5.6) в режиме связей: цветом
// открытого голоса, только по цепочкам, через которые он проходит. Идут
// от выхода карточки (справа внизу) к белой точке входа у карточки-цели.
// Если один из концов прокручен за край поля, лента не рисуется.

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

      return { key: `${from}>${to}`, from: start, to: end }
    })
    .filter(Boolean)
}

export default function ChainLines({ chains }) {
  const ribbons = useRibbons(() => measure(chains))

  return (
    <g className="ChainLines">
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
