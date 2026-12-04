// Кружки конфетти, осевшие на рабочих панелях (задача 6.2): хранилище
// вне React, как у шредера. Панели (карточки эффектов, плашки голосов)
// рисуют свой слой Deposits и подписываются на свои кружки.
//
//   drop(voice)  — кружок голоса оседает на случайную панель (Confetti);
//   spill(key)   — панель тянут: кружки ссыпаются (useNodeDrag);
//   blowAll()    — Surprise Me сдувает все кружки (useSurprise).
//
// Удалённая карточка уносит свои кружки в шредер сама: они — часть её
// DOM, шредер режет снимок вместе с ними.

import { pickSpot, pickTarget, spillPath } from '../../core/deposits.js'

// Сколько идут анимации, мс (как в Deposits.css)
const BLOW_MS = 650
const SPILL_MS = 700

const lying = new Map() // ключ панели → [{ id, fx, fy, r, voice }]
const listeners = new Map() // ключ панели → Set(listener)
const spillListeners = new Set()
let spilled = [] // ссыпающиеся кружки поверх всего
let counter = 0

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

function emit(key) {
  const pieces = lying.get(key) ?? []
  listeners.get(key)?.forEach((listener) => listener(pieces))
}

function set(key, pieces) {
  if (pieces.length) lying.set(key, pieces)
  else lying.delete(key)
  emit(key)
}

export function subscribe(key, listener) {
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key).add(listener)
  listener(lying.get(key) ?? [])
  return () => listeners.get(key)?.delete(listener)
}

export function onSpill(listener) {
  spillListeners.add(listener)
  listener(spilled)
  return () => spillListeners.delete(listener)
}

function emitSpill() {
  spillListeners.forEach((listener) => listener(spilled))
}

// Панели на странице: слои с data-deposit
function targets() {
  return [...document.querySelectorAll('[data-deposit]')].map((element) => ({
    key: element.dataset.deposit,
    voice: element.dataset.depositVoice,
    element
  }))
}

export function drop(voice) {
  const present = targets()
  // Кружки удалённых карточек больше никому не нужны
  const keys = new Set(present.map((t) => t.key))
  ;[...lying.keys()].forEach((key) => keys.has(key) || lying.delete(key))

  const key = pickTarget(
    present.map((t) => ({ ...t, count: lying.get(t.key)?.length ?? 0 })),
    voice
  )
  if (!key) return
  const { element } = present.find((t) => t.key === key)
  const { width, height } = element.getBoundingClientRect()
  if (width === 0 || height === 0) return

  const pieces = lying.get(key) ?? []
  const spot = pickSpot(
    width,
    height,
    pieces.map((p) => ({ x: p.fx * width, y: p.fy * height, r: p.r }))
  )
  counter += 1
  // Место — в долях панели: панель может стать шире или уже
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

export function spill(key) {
  const pieces = lying.get(key)
  if (!pieces) return
  const element = document.querySelector(`[data-deposit="${key}"]`)
  set(key, [])
  if (!element || reducedMotion()) return

  const rect = element.getBoundingClientRect()
  const falling = pieces.map((p) => ({
    ...p,
    left: rect.left + p.fx * rect.width,
    top: rect.top + p.fy * rect.height,
    ...spillPath()
  }))
  spilled = [...spilled, ...falling]
  emitSpill()
  setTimeout(() => {
    spilled = spilled.filter((p) => !falling.includes(p))
    emitSpill()
  }, SPILL_MS + 50)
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
