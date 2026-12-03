// Плавный ход ручек после Surprise Me (задача 4.2). Чистые функции.
//
// Сюрприз считается сразу целиком (core/surprise.js), но ручки не
// прыгают в новые значения, а доезжают до них примерно за такт — это и
// есть наша частичная автоматизация, её видно глазами и слышно.
// Переключатели, связи и инструменты меняются в начале хода.
//
// Дорожка (track) — одна едущая ручка: путь к ней в состоянии (как у
// handleChange), откуда, куда и шкала. Ручка едет равномерно по своей
// шкале: частоты — по логарифмической, как их ручки на экране.

import { EFFECTS } from './effects.js'
import { fromNormal, toNormal } from './scale.js'
import { VOICE_IDS } from './voices.js'

const VOLUME_RANGE = { min: 0, max: 100, scale: 'linear' }

// Длительность хода: один такт (4 доли) при текущем темпе, в мс
export function barMs(tempo) {
  return ((4 * 60) / tempo) * 1000
}

// Мягкий разгон и торможение
export function ease(t) {
  const x = Math.min(1, Math.max(0, t))
  return 0.5 - 0.5 * Math.cos(Math.PI * x)
}

// Ключ дорожки — чтобы помнить ручки, за которые взялся пользователь
export function trackKey(property) {
  return property.join('/')
}

// Какие ручки поедут: числовые параметры карточек, которые были и до
// сюрприза, и громкость голосов — если значение поменялось
export function glideTracks(before, after) {
  const tracks = []

  Object.keys(after.nodes).forEach((id) => {
    const old = before.nodes[id]
    const next = after.nodes[id]
    if (!old || old.type !== next.type) return

    Object.entries(EFFECTS[next.type].params).forEach(([name, param]) => {
      if (param.kind !== 'range') return
      const from = old.settings[name]
      const to = next.settings[name]
      if (from === to) return
      tracks.push({
        property: ['nodes', id, 'settings', name],
        from,
        to,
        range: { min: param.min, max: param.max, scale: param.scale }
      })
    })
  })

  VOICE_IDS.forEach((id) => {
    const from = before.voices[id].volume
    const to = after.voices[id].volume
    if (from === to) return
    tracks.push({
      property: ['voices', id, 'volume'],
      from,
      to,
      range: VOLUME_RANGE
    })
  })

  return tracks
}

// Значение ручки на доле хода t (0 — начало, 1 — конец)
export function glideValue(track, t) {
  if (t >= 1) return track.to
  if (t <= 0) return track.from
  const a = toNormal(track.from, track.range)
  const b = toNormal(track.to, track.range)
  return fromNormal(a + (b - a) * ease(t), track.range)
}
