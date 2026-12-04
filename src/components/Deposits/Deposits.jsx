import React, { useEffect, useState } from 'react'

import { subscribe } from './deposits.js'

// Слой осевшего конфетти (задача 6.2) внутри поверхности: плашки голоса
// (поверх названия) или поля эффектов (на коврике, под карточками).
// Указатель не перехватывает.
//
// target — ключ поверхности (voice:lead, field); voice — голос плашки:
// на неё не падают кружки того же голоса; max — предел кружков; avoid —
// селектор того, мимо чего кружки ложатся (карточки, кнопки).

function Piece({ piece, style }) {
  const classes = ['Deposit', `is-${piece.voice}`]
  if (piece.blowing) classes.push('is-blowing')
  return (
    <span
      className={classes.join(' ')}
      style={{
        width: piece.r * 2,
        height: piece.r * 2,
        '--r': `${piece.r}px`,
        // Сдуваются не все разом
        '--delay': `${(piece.id * 37) % 150}ms`,
        ...style
      }}
    />
  )
}

export default function Deposits({ target, voice, max, avoid }) {
  const [pieces, setPieces] = useState([])
  useEffect(() => subscribe(target, setPieces), [target])

  return (
    <div
      className="Deposits"
      data-deposit={target}
      data-deposit-voice={voice}
      data-deposit-max={max}
      data-deposit-avoid={avoid}
      aria-hidden="true"
    >
      {pieces.map((piece) => (
        <Piece
          key={piece.id}
          piece={piece}
          style={{
            left: `calc(${piece.fx * 100}% - ${piece.r}px)`,
            top: `calc(${piece.fy * 100}% - ${piece.r}px)`
          }}
        />
      ))}
    </div>
  )
}
