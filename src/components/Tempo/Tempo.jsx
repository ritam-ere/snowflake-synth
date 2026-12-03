import React, { useEffect, useRef } from 'react'

import { TEMPO } from '../../core/tempo.js'
import Icon from '../Icon/Icon.jsx'
import useKeyboardFocus from '../hooks/useKeyboardFocus.js'
import { SCALE_W, tempoFromDrag, tickX, ticks } from './tempoMath.js'

// Контрол темпа «линейка» (задача 1.2), 224 × 54: [ − ][ 80 BPM ][ + ].
//
// В середине число и шкала с засечками под неподвижной риской. Шкалу
// тянут мышкой влево-вправо, засечка идёт ровно за пальцем. Двойной
// клик — снова 80. Стрелки — шаг 1 BPM, с Shift — 10, Home / End — края.
// Кнопки − и + можно зажать: темп меняется, пока держите.
// Риска мигает на каждую долю, на первую долю такта — ярче.

const HOLD_MS = 400 // через сколько зажатая кнопка начинает повторять
const REPEAT_MS = 70 // шаг повтора
const BEAT_FLASH_MS = 110 // сколько горит риска на доле

const TICKS = ticks()

// Зажатая кнопка: один шаг сразу, потом повтор, пока держат
function useRepeat(action) {
  const timer = useRef(null)
  const latest = useRef(action)
  latest.current = action

  function stop() {
    clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(() => stop, [])

  function loop(delay) {
    timer.current = setTimeout(() => {
      latest.current()
      loop(REPEAT_MS)
    }, delay)
  }

  return {
    stop,
    handlers: {
      onPointerDown: (event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        stop()
        latest.current()
        loop(HOLD_MS)
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
      // Enter и пробел на кнопке дают click без указателя (detail = 0)
      onClick: (event) => {
        if (event.detail === 0) latest.current()
      }
    }
  }
}

function Step({ by, tempo, handleNudge }) {
  const atLimit = by < 0 ? tempo <= TEMPO.min : tempo >= TEMPO.max
  const { stop, handlers } = useRepeat(() => handleNudge(by))

  // Упёрлись в край — повтор больше не нужен
  useEffect(() => {
    if (atLimit) stop()
  }, [atLimit])

  return (
    <button
      type="button"
      className="Tempo-step"
      aria-label={by < 0 ? 'Slower' : 'Faster'}
      aria-keyshortcuts={by < 0 ? '-' : '='}
      aria-disabled={atLimit || undefined}
      title={by < 0 ? 'Slower (−)' : 'Faster (=)'}
      {...handlers}
    >
      <Icon name={by < 0 ? 'remove' : 'add'} />
    </button>
  )
}

export default function Tempo({ tempo, beats, handleChange, handleNudge }) {
  const property = ['tempo']
  const marker = useRef(null)
  const drag = useRef(null)
  const { keyboard, focusHandlers } = useKeyboardFocus()

  function set(value) {
    handleChange(property, value)
  }

  // ---------- Перетаскивание шкалы ----------

  function handlePointerDown(event) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ focusVisible: false })
    focusHandlers.onPointerDown()
    drag.current = { x: event.clientX, tempo }
    event.currentTarget.classList.add('is-dragging')
  }

  function handlePointerMove(event) {
    if (!drag.current) return
    set(tempoFromDrag(drag.current.tempo, event.clientX - drag.current.x))
  }

  function handlePointerUp(event) {
    if (!drag.current) return
    drag.current = null
    event.currentTarget.classList.remove('is-dragging')
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }

  function handleKeyDown(event) {
    const step = event.shiftKey ? 10 : 1
    const next = {
      ArrowLeft: tempo - step,
      ArrowDown: tempo - step,
      ArrowRight: tempo + step,
      ArrowUp: tempo + step,
      PageDown: tempo - 10,
      PageUp: tempo + 10,
      Home: TEMPO.min,
      End: TEMPO.max
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    set(next)
  }

  // ---------- Риска мигает на долях ----------
  // Позиция транспорта «сейчас», без упреждения планировщика; класс
  // ставится напрямую, без перерисовки React на каждом кадре

  useEffect(() => {
    let frame
    let last = null
    let off = null

    function tick() {
      const now = beats?.()
      if (now === null || now === undefined) {
        last = null
      } else {
        const beat = Math.floor(now)
        if (last !== null && beat !== last && marker.current) {
          marker.current.classList.add('is-beat')
          marker.current.classList.toggle('is-downbeat', beat % 4 === 0)
          clearTimeout(off)
          off = setTimeout(() => {
            marker.current?.classList.remove('is-beat', 'is-downbeat')
          }, BEAT_FLASH_MS)
        }
        last = beat
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(off)
    }
  }, [beats])

  return (
    <div className="Tempo">
      <Step by={-1} tempo={tempo} handleNudge={handleNudge} />

      <div
        className={keyboard ? 'Tempo-ruler is-keyboard' : 'Tempo-ruler'}
        role="slider"
        tabIndex={0}
        aria-label="Tempo"
        aria-valuemin={TEMPO.min}
        aria-valuemax={TEMPO.max}
        aria-valuenow={tempo}
        aria-valuetext={`${tempo} BPM`}
        title="Drag the ruler · double-click for 80"
        {...focusHandlers}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => set(TEMPO.default)}
        onKeyDown={handleKeyDown}
      >
        <div className="Tempo-readout">
          <span className="Tempo-value text-button">{tempo}</span>
          <span className="Tempo-unit text-small">BPM</span>
        </div>

        <div className="Tempo-ticks" aria-hidden="true">
          <svg
            className="Tempo-scale"
            width={SCALE_W + 2}
            height="14"
            viewBox={`-1 0 ${SCALE_W + 2} 14`}
            style={{ transform: `translateX(${-tickX(tempo) - 1}px)` }}
          >
            {TICKS.map((t) => (
              <line
                key={t.bpm}
                className={`Tempo-tick is-${t.size}`}
                x1={t.x}
                x2={t.x}
                y1={14}
                y2={t.size === 'long' ? 4 : t.size === 'mid' ? 8 : 10}
              />
            ))}
          </svg>
          <span className="Tempo-marker" ref={marker} />
        </div>
      </div>

      <Step by={1} tempo={tempo} handleNudge={handleNudge} />
    </div>
  )
}
