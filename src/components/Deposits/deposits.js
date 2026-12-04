// Кружки конфетти, осевшие на рабочих панелях (задача 6.2): хранилище
// вне React, как у шредера. Поверхности (плашки голосов, поле эффектов)
// рисуют свой слой Deposits и подписываются на свои кружки.
//
//   drop(voice)  — кружок голоса оседает на случайную поверхность (Confetti);
//   blowAll()    — Surprise Me сдувает все кружки (useSurprise).

import { pickSpot, pickTarget } from '../../core/deposits.js'

// Сколько идёт анимация сдувания, мс (как в Deposits.css)
const BLOW_MS = 650

const lying = new Map() // ключ поверхности → [{ id, fx, fy, r, voice }]
const listeners = new Map() // ключ поверхности → Set(listener)
let counter = 0

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

function set(key, pieces) {
  if (pieces.length) lying.set(key, pieces)
  else lying.delete(key)
  listeners.get(key)?.forEach((listener) => listener(pieces))
}

export function subscribe(key, listener) {
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key).add(listener)
  listener(lying.get(key) ?? [])
  return () => listeners.get(key)?.delete(listener)
}

// Поверхности на странице: слои с data-deposit
function targets() {
  return [...document.querySelectorAll('[data-deposit]')].map((element) => ({
    key: element.dataset.deposit,
    voice: element.dataset.depositVoice,
    max: element.dataset.depositMax
      ? Number(element.dataset.depositMax)
      : undefined,
    avoid: element.dataset.depositAvoid,
    element
  }))
}

// Прямоугольники того, мимо чего кружок ложится (карточки, кнопки), —
// в координатах слоя
function blockedRects(target, rect) {
  if (!target.avoid) return []
  const host = target.element.parentElement
  return [...host.querySelectorAll(target.avoid)].map((element) => {
    const r = element.getBoundingClientRect()
    return {
      left: r.left - rect.left,
      top: r.top - rect.top,
      right: r.right - rect.left,
      bottom: r.bottom - rect.top
    }
  })
}

export function drop(voice) {
  const present = targets()
  const key = pickTarget(
    present.map((t) => ({ ...t, count: lying.get(t.key)?.length ?? 0 })),
    voice
  )
  if (!key) return
  const target = present.find((t) => t.key === key)
  const rect = target.element.getBoundingClientRect()
  const { width, height } = rect
  if (width === 0 || height === 0) return

  const pieces = lying.get(key) ?? []
  const spot = pickSpot(
    width,
    height,
    pieces.map((p) => ({ x: p.fx * width, y: p.fy * height, r: p.r })),
    Math.random,
    blockedRects(target, rect)
  )
  if (!spot) return
  counter += 1
  // Место — в долях поверхности: она может стать шире или уже
  set(key, [
    ...pieces,
    {
      id: counter,
      fx: spot.x / width,
      fy: spot.y / height,
      r: spot.r,
      voice
    }
  ])
}

export function blowAll() {
  const keys = [...lying.keys()]
  if (keys.length === 0) return
  if (reducedMotion()) {
    keys.forEach((key) => set(key, []))
    return
  }
  keys.forEach((key) =>
    set(
      key,
      lying.get(key).map((p) => ({ ...p, blowing: true }))
    )
  )
  setTimeout(() => {
    keys.forEach((key) => {
      const rest = (lying.get(key) ?? []).filter((p) => !p.blowing)
      set(key, rest)
    })
  }, BLOW_MS + 200)
}
