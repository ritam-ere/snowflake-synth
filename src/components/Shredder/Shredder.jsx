import React, { useEffect, useState } from 'react'

import { onShred, stripPlan } from './shredder.js'

// Слой шредера (задача 5.7): поверх поля, не ловит мышь. Для каждой
// удалённой карточки — её снимок на прежнем месте. У нижнего края
// карточки появляется щель, карточка уходит в неё, а из-под щели
// выходят полоски, расходятся и падают.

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
  const strips = stripPlan(rect.width)

  return (
    <div
      className="Shredder-piece"
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        // Полоски раньше ушедшей карточки падают поверх тех, что ждут
        zIndex: 10000 - delay,
        '--w': `${rect.width}px`,
        '--h': `${rect.height}px`,
        '--delay': `${delay}ms`
      }}
    >
      {/* Над щелью: карточка целиком, уезжает вниз */}
      <div className="Shredder-top">
        <div className="Shredder-feed">
          <Card card={card} />
        </div>
      </div>

      {/* Под щелью: полоски — ломтики той же карточки */}
      <div className="Shredder-bottom">
        {strips.map((strip, i) => (
          <div
            key={i}
            className="Shredder-strip"
            style={{
              left: strip.left,
              width: strip.width + 0.5,
              '--drift': `${strip.drift}px`,
              '--turn': `${strip.turn}deg`,
              '--fall': `${i % 3}`
            }}
          >
            <div className="Shredder-feed" style={{ left: -strip.left }}>
              <Card card={card} />
            </div>
          </div>
        ))}
      </div>

      <div className="Shredder-mouth" />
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
