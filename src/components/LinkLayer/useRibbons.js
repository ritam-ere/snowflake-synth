import { useEffect, useRef, useState } from 'react'

import { isSettled, ribbonControls, stepSpring } from './ribbon.js'

// Ленты на каждом кадре (задача 5.6). measure() возвращает концы лент
// [{ key, from, to }], прочитанные из DOM, — поэтому ленты не отстают ни
// при прокрутке поля, ни при перетаскивании карточек, ни при ресайзе.
//
// Концы ленты всегда на месте, а опорные точки кривой догоняют свои
// места пружиной: когда тянешь карточку, лента изгибается, пружинит и
// успокаивается. React перерисовывает слой, только если что-то сдвинулось.
// При «уменьшить движение» пружины нет — опорные точки сразу на месте.

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

export default function useRibbons(measure) {
  const [ribbons, setRibbons] = useState([])
  const latest = useRef(measure)
  latest.current = measure

  useEffect(() => {
    const springs = new Map()
    const still = reducedMotion()
    let last = ''
    let previous = null
    let frame

    function tick(time) {
      const dt = previous === null ? 0 : (time - previous) / 1000
      previous = time

      const next = latest.current().map(({ key, from, to }) => {
        const { c1, c2 } = ribbonControls(from, to)
        const target = [c1.x, c1.y, c2.x, c2.y]
        let spring = springs.get(key)

        if (!spring || still) {
          spring = { position: target, velocity: [0, 0, 0, 0] }
        } else {
          const position = []
          const velocity = []
          target.forEach((goal, i) => {
            const step = stepSpring(
              spring.position[i],
              spring.velocity[i],
              goal,
              dt
            )
            const done = isSettled(step.position, step.velocity, goal)
            position.push(done ? goal : step.position)
            velocity.push(done ? 0 : step.velocity)
          })
          spring = { position, velocity }
        }
        springs.set(key, spring)

        const [x1, y1, x2, y2] = spring.position
        return { key, from, to, c1: { x: x1, y: y1 }, c2: { x: x2, y: y2 } }
      })

      // Ленты, которых больше нет, забываем
      const keys = new Set(next.map((ribbon) => ribbon.key))
      for (const key of springs.keys()) if (!keys.has(key)) springs.delete(key)

      const signature = next
        .map(({ key, from, to, c1, c2 }) =>
          [key, from.x, from.y, to.x, to.y, c1.x, c1.y, c2.x, c2.y]
            .map((n) => (typeof n === 'number' ? n.toFixed(1) : n))
            .join(',')
        )
        .join('|')
      if (signature !== last) {
        last = signature
        setRibbons(next)
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return ribbons
}
