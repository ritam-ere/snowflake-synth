import React, { useEffect, useState } from 'react'

import { onShred, tearPlan } from './shredder.js'

// Слой шредера (задача 5.7): поверх поля, не ловит мышь. Для каждой
// удалённой карточки — её снимок на прежнем месте. Снимок сразу рвётся
// на 3–4 полоски с зубчатыми краями, они разлетаются и исчезают.
// Каждая полоска — полная копия карточки, обрезанная clip-path.

// Вставляет готовый DOM-снимок карточки в обёртку
function Card({ card }) {
  return (
    <div
      className="Shredder-card"
      ref={(element) => {
        if (element && !element.firstChild) {
          element.appendChild(card.cloneNode(true))
        }
      }}
    />
  )
}

function Piece({ piece }) {
  const { rect, card, delay } = piece
  const strips = tearPlan(rect.width, rect.height)

  return (
    <div
      className="Shredder-piece"
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        // Полоски раньше удалённой карточки летят поверх тех, что ждут
        zIndex: 10000 - delay,
        '--delay': `${delay}ms`
      }}
    >
      {strips.map((strip, i) => (
        <div
          key={i}
          className="Shredder-strip"
          style={{
            clipPath: strip.polygon,
            transformOrigin: `${strip.origin}px 50%`,
            '--drift': `${strip.drift}px`,
            '--fall': `${strip.fall}px`,
            '--turn': `${strip.turn}deg`
          }}
        >
          <Card card={card} />
        </div>
      ))}
    </div>
  )
}

export default function Shredder() {
  const [pieces, setPieces] = useState([])
  useEffect(() => onShred(setPieces), [])

  if (pieces.length === 0) return null
  return (
    <div className="Shredder" aria-hidden="true">
      {pieces.map((piece) => (
        <Piece key={piece.key} piece={piece} />
      ))}
    </div>
  )
}
