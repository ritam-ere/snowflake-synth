// Цепочки эффектов (задача 2.1 ТЗ второго модуля). Чистые функции без
// React и Tone.js.
//
// Связь бывает двух видов:
//   голос → эффект   — state.links  = [{ voice, node }]
//   эффект → эффект  — state.chains = [{ from, to }]
//
// Правила цепочек: нельзя связать эффект с самим собой, повторить ту же
// связь и замкнуть круг — звук начал бы нарастать сам от себя.

import { VOICE_IDS } from './voices.js'

export function isChained(state, from, to) {
  return state.chains.some((c) => c.from === from && c.to === to)
}

// Куда уходит звук из эффекта
export function chainsFrom(state, nodeId) {
  return state.chains.filter((c) => c.from === nodeId).map((c) => c.to)
}

// Откуда звук приходит в эффект по цепочкам
export function chainsTo(state, nodeId) {
  return state.chains.filter((c) => c.to === nodeId).map((c) => c.from)
}

// Можно ли дойти по цепочкам от start до target
function reaches(chains, start, target) {
  const seen = new Set()
  const stack = [start]

  while (stack.length > 0) {
    const id = stack.pop()
    if (id === target) return true
    if (seen.has(id)) continue
    seen.add(id)
    chains.forEach((c) => {
      if (c.from === id) stack.push(c.to)
    })
  }

  return false
}

// Почему связь from → to нельзя добавить, или null, если можно:
//   missing   — такого эффекта нет;
//   self      — эффект сам с собой;
//   duplicate — такая связь уже есть;
//   cycle     — связь замкнёт круг (из to уже можно дойти до from)
export function chainError(state, from, to) {
  if (!state.nodes[from] || !state.nodes[to]) return 'missing'
  if (from === to) return 'self'
  if (isChained(state, from, to)) return 'duplicate'
  if (reaches(state.chains, to, from)) return 'cycle'
  return null
}

export function canChain(state, from, to) {
  return chainError(state, from, to) === null
}

// Голоса, звук которых доходит до эффекта — напрямую или по цепочке,
// в постоянном порядке lead → bass → extra
export function voicesThrough(state, nodeId) {
  return VOICE_IDS.filter((voice) =>
    state.links.some(
      (l) => l.voice === voice && reaches(state.chains, l.node, nodeId)
    )
  )
}
