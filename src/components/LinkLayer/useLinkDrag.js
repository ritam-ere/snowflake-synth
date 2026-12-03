import { useEffect, useRef, useState } from 'react'

import { canChain, voicesThrough } from '../../core/chains.js'

// Протягивание связи мышью или пальцем (Pointer Events). Два вида:
//   от нижней зоны плашки голоса к ноде (задача 4.3) — LINK;
//   от выхода карточки эффекта к другой карточке (задача 2.3) — CHAIN.
// Пока тянем, кривая идёт за указателем, карточка под ним подсвечивается.
// Отпустили над карточкой — связь создаётся, мимо или Esc — отмена.
// Если цепочку сюда нельзя (круг, повтор), карточка коротко «мотает
// головой», а связь не создаётся.
//
// Возвращает drag и функции начала:
//   drag = { voice | node, color, from, to, target, allowed } или null
//   color у цепочки — первый голос, который через неё пойдёт

const REFUSE_MS = 560

// Нода под указателем: у карточки ноды есть data-node-id
function nodeAt(x, y) {
  const element = document.elementFromPoint(x, y)
  return element?.closest('[data-node-id]')?.dataset.nodeId ?? null
}

function centerOf(element) {
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

// Точка голоса: нижний центр плашки
function voiceAnchor(voice) {
  const tab = document.querySelector(`[data-voice-tab="${voice}"]`)
  const rect = tab.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.bottom }
}

// Карточка «мотает головой»: сюда цепочку нельзя
function refuse(nodeId) {
  const card = document.querySelector(`[data-node-id="${nodeId}"]`)
  if (!card) return
  card.classList.remove('is-refused')
  // Перезапуск анимации, если отказали два раза подряд
  void card.offsetWidth
  card.classList.add('is-refused')
  setTimeout(() => card.classList.remove('is-refused'), REFUSE_MS)
}

export default function useLinkDrag(dispatch, getState) {
  const [drag, setDrag] = useState(null)
  const current = useRef(null)

  function update(next) {
    current.current = next
    setDrag(next)
  }

  // Цель под указателем; у цепочки — можно ли её туда протянуть.
  // Своя же карточка — тоже цель, только запретная: эффект сам в себя
  // замкнул бы звук в круг. Пока указатель не отошёл от выхода, её не
  // подсвечиваем, чтобы карточка не вспыхивала в момент нажатия
  function targetAt(d, x, y) {
    const target = nodeAt(x, y)
    if (!d.node) return { target, allowed: Boolean(target) }
    if (!target) return { target: null, allowed: false }
    if (target === d.node && Math.hypot(x - d.from.x, y - d.from.y) < 24) {
      return { target: null, allowed: false }
    }
    return { target, allowed: canChain(getState(), d.node, target) }
  }

  function startDrag(voice, event) {
    if (event.button !== 0) return
    event.preventDefault()
    update({
      voice,
      from: voiceAnchor(voice),
      to: { x: event.clientX, y: event.clientY },
      target: null,
      allowed: false
    })
  }

  function startChain(nodeId, event) {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    update({
      node: nodeId,
      color: voicesThrough(getState(), nodeId)[0] ?? null,
      from: centerOf(event.currentTarget),
      to: { x: event.clientX, y: event.clientY },
      target: null,
      allowed: false
    })
  }

  useEffect(() => {
    if (!drag) return

    function handleMove(event) {
      const d = current.current
      update({
        ...d,
        to: { x: event.clientX, y: event.clientY },
        ...targetAt(d, event.clientX, event.clientY)
      })
    }

    function handleUp(event) {
      const d = current.current
      const { target, allowed } = targetAt(d, event.clientX, event.clientY)
      if (target && d.voice) {
        dispatch({ type: 'LINK', voice: d.voice, nodeId: target })
      } else if (target && allowed) {
        dispatch({ type: 'CHAIN', from: d.node, to: target })
      } else if (target) {
        refuse(target)
      }
      update(null)
    }

    function handleCancel() {
      update(null)
    }

    function handleKey(event) {
      if (event.key === 'Escape') update(null)
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
      window.removeEventListener('keydown', handleKey)
    }
    // Слушатели нужны, пока идёт перетаскивание
  }, [drag !== null])

  return { drag, startDrag, startChain }
}
