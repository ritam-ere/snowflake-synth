import React from 'react'

import ChainLines from './ChainLines.jsx'
import LinkLines from './LinkLines.jsx'
import { linkPath } from './linkPath.js'

// Слой поверх поля нод (под плашками голосов) для связей:
//   drag   — связь, которую сейчас тянут: от голоса (4.3) или от выхода
//            карточки (2.3);
//   voice  — открытый голос (режим связей, 4.4): линии ко всем его нодам
//            и дальше по цепочкам, через которые он проходит (chains).
// Не перехватывает указатель
export default function LinkLayer({ chains = [], drag, voice }) {
  // Цвет: голос, у цепочки — первый голос, который через неё пойдёт,
  // белый — если через неё пока не идёт ни один
  const color = drag ? (drag.voice ?? drag.color ?? 'chain') : voice
  const classes = ['LinkLayer']
  if (color) classes.push(`LinkLayer-${color}`)
  if (drag?.node && drag.target && !drag.allowed) classes.push('is-refused')

  return (
    <svg className={classes.join(' ')} aria-hidden="true">
      {voice && !drag && (
        <>
          <LinkLines voice={voice} />
          <ChainLines chains={chains} />
        </>
      )}
      {drag && (
        <>
          <path className="LinkLayer-curve" d={linkPath(drag.from, drag.to)} />
          <circle
            className="LinkLayer-end"
            cx={drag.to.x}
            cy={drag.to.y}
            r="5"
          />
        </>
      )}
    </svg>
  )
}
