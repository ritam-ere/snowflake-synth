import React, { useEffect, useRef } from 'react'

import {
  blow,
  burst,
  burstPoint,
  burstSize,
  CUT_SWEEP,
  cutAt,
  cutEnds,
  cutLine,
  gustDelay,
  isGone,
  loopIndex,
  overflow,
  push,
  restPoint,
  split,
  step
} from '../../core/confetti.js'
import { DEPOSIT_CHANCE } from '../../core/deposits.js'
import { VOICE_IDS } from '../../core/voices.js'
import { drop } from '../Deposits/deposits.js'

// Конфетти на столе слева (задача 6.1). Нота голоса — вспышка плоских
// кружков в цветах этого голоса, у каждого тень-полумесяц; они
// скользят и останавливаются, курсор их расталкивает, в начале круга мелодии стол сдувает. Физика —
// core/confetti.js, здесь только кадры и рисование.
//
// Первый удар ножниц сэмплера (не повтор при удержании) режет стол:
// по нему пробегает пунктир разреза, задетые кружки распадаются на
// половинки (6.3).
//
// При «уменьшить движение» кружки не летят: появляются сразу на месте
// остановки и тихо проявляются, а в начале круга тают.

// Сколько длится проявление и таяние, с
const APPEAR = 0.3
const FADE = 0.6

// Тень — копия кружка цвета стола, сдвинутая вниз-вправо на долю
// радиуса. На пустом столе не видна, на соседних кружках вырезает
// полумесяц — как в референсе
const SHADOW_X = 0.22
const SHADOW_Y = 0.3

// Пунктир разреза: штрих и промежуток, px; сколько держится после
// того, как дошёл до края, и сколько тает, с
const CUT_DASH = [10, 8]
const CUT_HOLD = 0.15
const CUT_FADE = 0.45

// Оттенки голоса и цвет тени из переменных CSS (stylesheets/vars.css).
// Слишком тёмные оттенки (плашка bass) на тёмном столе не видны — их
// пропускаем
function readColors(element) {
  const style = getComputedStyle(element)
  const read = (name) => style.getPropertyValue(name).trim()
  const shades = {}
  VOICE_IDS.forEach((voice) => {
    const colors = ['', '-plate', '-ink']
      .map((suffix) => read(`--voice-${voice}${suffix}`))
      .filter((value) => value && brightness(value) > 0.25)
    shades[voice] = [...new Set(colors)]
  })
  return {
    shades,
    shadow: read('--confetti-shadow'),
    cut: read('--white-40')
  }
}

function brightness(hex) {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  if (Number.isNaN(n)) return 1
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

export default function Confetti({ engine }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const { shades, shadow, cut: cutColor } = readColors(canvas)
    let pieces = []
    let cuts = [] // разрезы на столе: { line, born, waiting }
    let width = 0
    let height = 0
    let dpr = 1
    let now = 0
    let loop = null
    let cursor = null

    function resize() {
      const rect = canvas.getBoundingClientRect()
      dpr = window.devicePixelRatio || 1
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    function launch(note) {
      const colors = shades[note.voice]
      if (!colors?.length || width === 0) return
      const { x, y } = burstPoint(width, height)
      const born = burst(x, y, burstSize(note.velocity), colors.length)
      born.forEach((piece) => {
        piece.voice = note.voice
        if (calm) {
          Object.assign(piece, restPoint(piece), { vx: 0, vy: 0 })
          piece.alpha = 0
          piece.appearing = true
        }
      })
      pieces.push(...born)
      // Иногда кружок со стола оседает на карточку или плашку (6.2)
      if (Math.random() < DEPOSIT_CHANCE) drop(note.voice)

      // Переполнение: старые кружки тают
      let extra = overflow(pieces.filter((p) => !p.fading).length)
      for (const piece of pieces) {
        if (extra === 0) break
        if (!piece.fading) {
          piece.fading = true
          extra -= 1
        }
      }
    }

    // Ножницы: разрез через стол. Кружки, которые он задевает, ждут,
    // пока он до них дойдёт (waiting)
    function cut(id, first) {
      if (id !== 'scissors' || !first || width === 0) return
      const line = cutLine(width, height)
      const waiting = new Map()
      pieces.forEach((piece) => {
        const at = cutAt(piece, line)
        if (at !== null) waiting.set(piece, calm ? 0 : at)
      })
      cuts.push({ line, born: now, waiting })
    }

    // Начало круга мелодии: стол сдувает (спокойно — всё тает)
    function gust() {
      pieces.forEach((piece) => {
        if (calm) piece.fading = true
        else if (!piece.gust) piece.blowAt = now + gustDelay(piece, height)
      })
    }

    function handleMove(event) {
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      cursor =
        x >= 0 && y >= 0 && x <= rect.width && y <= rect.height
          ? { x, y }
          : null
    }
    function handleLeave() {
      cursor = null
    }

    // Кружок или половинка (полукруг от angle до angle + π), со сдвигом
    function shape(piece, dx, dy) {
      ctx.beginPath()
      if (piece.half) {
        ctx.arc(
          piece.x + dx,
          piece.y + dy,
          piece.r,
          piece.angle,
          piece.angle + Math.PI
        )
        ctx.closePath()
      } else {
        ctx.arc(piece.x + dx, piece.y + dy, piece.r, 0, Math.PI * 2)
      }
      ctx.fill()
    }

    let frame
    let last = performance.now()

    function tick(time) {
      const dt = Math.min(0.05, (time - last) / 1000)
      last = time
      now += dt

      const current = loopIndex(engine.beats(), engine.loopBeats?.())
      if (current !== null && loop !== null && current > loop) gust()
      if (current !== null) loop = current

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      // Разрез дошёл до кружка — тот распадается на половинки
      cuts.forEach(({ line, born, waiting }) => {
        const reach = calm ? 1 : (now - born) / CUT_SWEEP
        waiting.forEach((at, piece) => {
          if (at > reach) return
          waiting.delete(piece)
          const index = pieces.indexOf(piece)
          if (index === -1 || piece.fading || piece.gust) return
          const halves = split(piece, line)
          if (calm)
            halves.forEach((half) =>
              Object.assign(half, { vx: 0, vy: 0, spin: 0 })
            )
          pieces.splice(index, 1, ...halves)
        })
      })

      pieces = pieces.filter((piece) => {
        if (piece.blowAt !== undefined && now >= piece.blowAt) {
          piece.blowAt = undefined
          blow(piece)
        }
        if (!calm && cursor && !piece.gust) push(piece, cursor, dt)
        step(piece, dt, width, height)

        if (piece.appearing) {
          piece.alpha = Math.min(1, piece.alpha + dt / APPEAR)
          if (piece.alpha === 1) piece.appearing = false
        }
        if (piece.fading) piece.alpha -= dt / FADE
        if (piece.alpha <= 0 || (piece.gust && isGone(piece, width, height))) {
          return false
        }

        ctx.globalAlpha = piece.alpha
        ctx.fillStyle = shadow
        shape(piece, piece.r * SHADOW_X, piece.r * SHADOW_Y)
        ctx.fillStyle = shades[piece.voice][piece.shade]
        shape(piece, 0, 0)
        return true
      })

      // Пунктир разреза поверх кружков: бежит от края к краю, держится
      // и тает
      cuts = cuts.filter((entry) => {
        const age = now - entry.born
        const sweep = calm ? 1 : Math.min(1, age / CUT_SWEEP)
        const after = age - (calm ? 0 : CUT_SWEEP) - CUT_HOLD
        const alpha = after > 0 ? 1 - after / CUT_FADE : 1
        if (alpha <= 0) return false
        const { x1, y1, x2, y2 } = cutEnds(entry.line)
        ctx.globalAlpha = alpha
        ctx.strokeStyle = cutColor
        ctx.lineWidth = 2
        ctx.lineCap = 'round'
        ctx.setLineDash(CUT_DASH)
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x1 + (x2 - x1) * sweep, y1 + (y2 - y1) * sweep)
        ctx.stroke()
        ctx.setLineDash([])
        return true
      })
      ctx.globalAlpha = 1

      frame = requestAnimationFrame(tick)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    const unsubscribe = engine.onNote(launch)
    const unsubscribeHits = engine.onSamplerHit?.(cut)
    window.addEventListener('pointermove', handleMove)
    document.documentElement.addEventListener('pointerleave', handleLeave)
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      unsubscribe()
      unsubscribeHits?.()
      window.removeEventListener('pointermove', handleMove)
      document.documentElement.removeEventListener('pointerleave', handleLeave)
    }
  }, [engine])

  return <canvas ref={canvasRef} className="Confetti" aria-hidden="true" />
}
