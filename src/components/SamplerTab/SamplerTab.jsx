import React, { useEffect, useRef } from 'react'

// Плашка сэмплера (задача 3.2): узкая, волнистой формы, со звёздочкой.
// Стоит в ряду голосов справа от extra.
//
// Нажали (мышь, палец, пробел) — удар: случайный звук из трёх, не тот же,
// что прозвучал последним. Держите — удары идут восьмыми в темпе.
// Enter на плашке — один удар. К эффектам плашка не подключается:
// ни выхода, ни лампочек; настроек у неё нет.
//
// На каждый удар звёздочка на долю секунды поворачивается на свой угол и
// окрашивается в цвет звука; класс ставится прямо в DOM, без перерисовки.

// Размеры по эскизу: плашка ~150 px при экране 1280, стороны заметно
// прогнуты внутрь, углы торчат, как у подушки
const W = 150
const H = 160
const CORNER = 30
const BOW = 18 // насколько стороны прогибаются внутрь
const HIT_MS = 170

// Подушка: скруглённые углы, стороны прогнуты внутрь
const SHAPE =
  `M ${CORNER} 0 Q ${W / 2} ${BOW} ${W - CORNER} 0 ` +
  `Q ${W} 0 ${W} ${CORNER} Q ${W - BOW} ${H / 2} ${W} ${H - CORNER} ` +
  `Q ${W} ${H} ${W - CORNER} ${H} Q ${W / 2} ${H - BOW} ${CORNER} ${H} ` +
  `Q 0 ${H} 0 ${H - CORNER} Q ${BOW} ${H / 2} 0 ${CORNER} Q 0 0 ${CORNER} 0 Z`

// Звёздочка-цветок из шести толстых лучей с отверстием в середине
const RAYS = [0, 60, 120]
const STAR = 64

export default function SamplerTab({ engine }) {
  const star = useRef(null)
  const holding = useRef(false)

  useEffect(() => {
    let off = null
    const unsubscribe = engine.onSamplerHit((id) => {
      const el = star.current
      if (!el) return
      el.classList.remove('is-scissors', 'is-paper', 'is-glass')
      // Перезапуск перехода, если удары идут подряд
      void el.getBoundingClientRect()
      el.classList.add('is-hit', `is-${id}`)
      clearTimeout(off)
      off = setTimeout(() => {
        el.classList.remove('is-hit', 'is-scissors', 'is-paper', 'is-glass')
      }, HIT_MS)
    })
    return () => {
      unsubscribe()
      clearTimeout(off)
    }
  }, [engine])

  function handlePointerDown(event) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    holding.current = true
    engine.samplerPress('pointer')
  }

  function handlePointerUp() {
    if (!holding.current) return
    holding.current = false
    engine.samplerRelease('pointer')
  }

  return (
    <button
      type="button"
      className="SamplerTab"
      aria-label="Sampler: scissors, paper, glasses"
      aria-keyshortcuts="Space"
      title="Sampler · Space · hold for eighths"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      onClick={(event) => {
        // Enter на кнопке даёт click без указателя (detail = 0)
        if (event.detail === 0) engine.samplerTap()
      }}
    >
      <svg
        className="SamplerTab-shape"
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
      >
        <path d={SHAPE} />
      </svg>
      <svg
        className="SamplerTab-star"
        ref={star}
        width={STAR}
        height={STAR}
        viewBox="-32 -32 64 64"
        aria-hidden="true"
      >
        {RAYS.map((angle) => (
          <line
            key={angle}
            x1="0"
            y1="-20"
            x2="0"
            y2="20"
            transform={`rotate(${angle})`}
          />
        ))}
        <circle className="SamplerTab-hole" r="4.5" />
      </svg>
    </button>
  )
}
