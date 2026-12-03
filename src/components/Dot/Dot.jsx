import React from 'react'

// Точка связи голоса (Dot из кита) в цвете голоса.
//   default — 10px: голос подключён к ноде;
//   add     — 32px с «+»: подключить голос;
//   delete  — 32px с «×»: отключить голос.
// Обводка 4px цвета фона отделяет точку от того, на чём она лежит
// (у add и delete — пунктирная). Кликабельна, если передан handleClick.
//
// voice="chain" — точка выхода и входа цепочки (задача 2.3). В voices —
// голоса, которые через неё идут: точка их цвета, а если голосов
// несколько, она поделена на равные цветные доли. Без голосов — серая.

// Заливка точки цепочки: один цвет или доли по кругу
export function voicesFill(voices = []) {
  if (voices.length === 0) return undefined
  if (voices.length === 1) return `var(--voice-${voices[0]})`
  const step = 100 / voices.length
  const parts = voices.map(
    (voice, i) => `var(--voice-${voice}) ${i * step}% ${(i + 1) * step}%`
  )
  return `conic-gradient(${parts.join(', ')})`
}

export default function Dot({
  voice,
  voices,
  variant = 'default',
  label,
  handleClick
}) {
  const classes = ['Dot', `Dot-${variant}`, `Dot-${voice}`]
  const content = variant === 'default' ? null : <span className="Dot-sign" />
  const fill = variant === 'default' ? voicesFill(voices) : undefined
  const style = fill ? { background: fill } : undefined

  if (!handleClick) {
    return (
      <span className={classes.join(' ')} style={style}>
        {content}
      </span>
    )
  }

  return (
    <button
      type="button"
      className={classes.join(' ')}
      style={style}
      aria-label={label}
      onClick={handleClick}
    >
      {content}
    </button>
  )
}
