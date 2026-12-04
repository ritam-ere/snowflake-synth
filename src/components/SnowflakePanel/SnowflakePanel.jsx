import React from 'react'

import Button from '../Button/Button.jsx'
import MatRuler from '../MatRuler/MatRuler.jsx'
import Confetti from '../Confetti/Confetti.jsx'

// Панель слева: 324 px раскрыта, 80 px свёрнута. Снизу — разметка угла
// коврика (MatRuler), поверх неё — стол с конфетти: каждая сыгранная
// нота — вспышка кружков цвета голоса (components/Confetti)
export default function SnowflakePanel({
  engine,
  open,
  cell,
  line,
  handleToggle
}) {
  return (
    <aside className={open ? 'SnowflakePanel' : 'SnowflakePanel is-closed'}>
      <MatRuler cell={cell} line={line} />
      <Confetti engine={engine} />

      <div className="SnowflakePanel-toggle">
        <Button
          icon="collapse"
          label={open ? 'Collapse panel' : 'Expand panel'}
          handleClick={handleToggle}
        />
      </div>
    </aside>
  )
}
