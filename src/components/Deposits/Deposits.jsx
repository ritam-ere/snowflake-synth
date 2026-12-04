import React, { useEffect, useState } from 'react'

import { onSpill, subscribe } from './deposits.js'

// Слой осевшего конфетти (задача 6.2) внутри панели: карточки эффекта
// или плашки голоса. Лежит под ручками (z-index −1 внутри панели с
// isolation) и не перехватывает указатель.
//
// target — ключ панели (node:n1, voice:lead), voice — голос плашки: на
// неё не падают кружки того же голоса.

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

export default function Deposits({ target, voice }) {
  const [pieces, setPieces] = useState([])
  useEffect(() => subscribe(target, setPieces), [target])

  return (
    <div
      className="Deposits"
      data-deposit={target}
      data-deposit-voice={voice}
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

// Ссыпающиеся кружки: поверх всего, падают и тают (одна копия в App)
export function DepositSpill() {
  const [pieces, setPieces] = useState([])
  useEffect(() => onSpill(setPieces), [])

  if (pieces.length === 0) return null
  return (
    <div className="DepositSpill" aria-hidden="true">
      {pieces.map((piece) => (
        <Piece
          key={piece.id}
          piece={piece}
          style={{
            left: piece.left - piece.r,
            top: piece.top - piece.r,
            '--dx': `${piece.dx}px`,
            '--dy': `${piece.dy}px`
          }}
        />
      ))}
    </div>
  )
}
