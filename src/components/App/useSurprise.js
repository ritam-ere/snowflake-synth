import { useEffect, useRef } from 'react'

import { barMs, glideTracks, glideValue, trackKey } from '../../core/glide.js'
import { reducer } from '../../core/state.js'
import { blowAll } from '../Deposits/deposits.js'

// Surprise Me с плавным ходом ручек (задачи 4.1 и 4.2).
//
// Сюрприз считается сразу целиком: переключатели, связи, цепочки и
// инструменты меняются в начале. Ручки и громкость голосов возвращаются
// к прежним значениям и едут к новым примерно за такт, кадр за кадром
// (core/glide.js). Если взяться за ручку, пока она едет, она
// останавливается и дальше слушается только вас (release).
//
// Возвращает { surprise, release }

// Число-зерно для сюрприза: случайность живёт здесь, в обработчике
// нажатия, а редьюсер остаётся чистым
function newSeed() {
  return Math.floor(Math.random() * 2 ** 31)
}

export default function useSurprise(dispatch, latest) {
  const glide = useRef(null)
  const frame = useRef(null)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function tick(now) {
    const g = glide.current
    if (!g) return
    const t = (now - g.start) / g.duration
    const changes = g.tracks
      .filter((track) => !g.released.has(trackKey(track.property)))
      .map((track) => ({
        property: track.property,
        value: glideValue(track, t)
      }))
    if (changes.length > 0) dispatch({ type: 'SET_MANY', changes })

    if (t >= 1) {
      glide.current = null
      return
    }
    frame.current = requestAnimationFrame(tick)
  }

  function surprise() {
    // Осевшее конфетти сдувает (6.2)
    blowAll()
    const before = latest.current
    const seed = newSeed()
    const after = reducer(before, { type: 'SURPRISE', seed })
    const tracks = glideTracks(before, after)

    // Оба действия в одном обработчике — React применит их вместе,
    // и звук ни на миг не услышит ручки в новых значениях
    dispatch({ type: 'SURPRISE', seed })
    dispatch({
      type: 'SET_MANY',
      changes: tracks.map((track) => ({
        property: track.property,
        value: track.from
      }))
    })

    glide.current = {
      tracks,
      start: performance.now(),
      duration: barMs(after.tempo),
      released: new Set()
    }
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(tick)
  }

  // Пользователь взялся за ручку — её ход останавливается
  function release(property) {
    if (Array.isArray(property)) {
      glide.current?.released.add(trackKey(property))
    }
  }

  return { surprise, release }
}
