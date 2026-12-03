import React from 'react'

import ChainLines from './ChainLines.jsx'
import LinkLines from './LinkLines.jsx'
import Ribbon from './Ribbon.jsx'
import useRibbons from './useRibbons.js'

// Слой поверх поля нод (под плашками голосов) для связей:
//   drag   — связь, которую сейчас тянут: от голоса (4.3) или от выхода
//            карточки (2.3);
//   voice  — открытый голос (режим связей, 4.4): ленты ко всем его нодам
//            и дальше по цепочкам, через которые он проходит (chains).
// Все связи — ленты-серпантин (5.6): полоски бегут со скоростью темпа,
// один шаг полоски — восьмая нота. Слой не перехватывает указатель.

// Протягиваемая лента: конец у курсора, пружина у опорных точек
function DragRibbon({ from, to }) {
  const [ribbon] = useRibbons(() => [{ key: 'drag', from, to }])
  if (!ribbon) return null
  return (
    <Ribbon from={ribbon.from} c1={ribbon.c1} c2={ribbon.c2} to={ribbon.to} />
  )
}

export default function LinkLayer({ chains = [], drag, voice, tempo = 80 }) {
  // Цвет: голос, у цепочки — первый голос, который через неё пойдёт,
  // белый — если через неё пока не идёт ни один
  const color = drag ? (drag.voice ?? drag.color ?? 'chain') : voice
  const classes = ['LinkLayer']
  if (color) classes.push(`LinkLayer-${color}`)
  if (drag?.node && drag.target && !drag.allowed) classes.push('is-refused')

  // Восьмая нота в секундах
  const style = { '--ribbon-period': `${30 / tempo}s` }

  return (
    <svg className={classes.join(' ')} style={style} aria-hidden="true">
      {voice && !drag && (
        <>
          <LinkLines voice={voice} />
          <ChainLines chains={chains} />
        </>
      )}
      {drag && (
        <>
          <DragRibbon from={drag.from} to={drag.to} />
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
