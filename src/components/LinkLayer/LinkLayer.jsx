import React from 'react'

import ChainLines from './ChainLines.jsx'
import LinkLines from './LinkLines.jsx'
import { linkPath } from './linkPath.js'

// Слой поверх поля нод (под плашками голосов) для связей:
//   chains — цепочки эффект → эффект, видны всегда (задача 2.3);
//   drag   — связь, которую сейчас тянут: от голоса (4.3) или от выхода
//            карточки (2.3);
//   voice  — открытый голос: линии ко всем его нодам (задача 4.4).
// Не перехватывает указатель
export default function LinkLayer({ chains = [], drag, voice }) {
  // Цвет протягиваемой связи: голос или белый у цепочки
  const color = drag ? (drag.voice ?? 'chain') : voice
  const classes = ['LinkLayer']
  if (color) classes.push(`LinkLayer-${color}`)
  if (drag?.node && drag.target && !drag.allowed) classes.push('is-refused')

  return (
    <svg className={classes.join(' ')} aria-hidden="true">
      <ChainLines chains={chains} />
      {voice && !drag && <LinkLines voice={voice} />}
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
