// Перевод параметров эффекта из состояния ядра в значения Tone.js
// (таблица раздела 9 ТЗ). Чистые функции без звука — их проверяют тесты.

import { TEMPO, noteSeconds } from '../core/tempo.js'

// Reverb: Decay 0–1 → roomSize 0.2–0.93
export function reverbRoomSize(decay) {
  return 0.2 + decay * 0.73
}

// Reverb — схема JCReverb (Tone.js): три allpass-фильтра и четыре
// гребенчатых фильтра с обратной связью. Задержки и базовые резонансы
// гребёнок — как в Tone; Room Size добавляет к резонансу от −0.733 до
// +0.197 (Scale в JCReverb). Обратная связь всегда меньше 1 — звук не
// разгоняется сам от себя
export const COMB_DELAYS = [1687, 1601, 2053, 2251].map((n) => n / 25000)
const COMB_RESONANCES = [0.773, 0.802, 0.753, 0.733]

export function combFeedbacks(roomSize) {
  return COMB_RESONANCES.map((base) => base - 0.733 + roomSize * 0.93)
}

// Distortion: Drive 0–1 → distortion 0.05–0.8
export function distortionAmount(drive) {
  return 0.05 + drive * 0.75
}

// Delay L/R: уровни связей внутри дилея.
// in*  — вход в линию, LL/RR/LR/RL — обратная связь (из линии → в линию),
// out* — выход линии в ухо (outLR: левая линия → правое ухо).
// Ping-Pong: вход только в левую линию, эхо перекрёстно прыгает L → R → L,
// левая линия звучит слева, правая справа.
// Без Ping-Pong: вход в обе линии, каждая повторяет сама себя,
// каждое эхо звучит в обоих ушах
const HALF = Math.SQRT1_2

export function delayGains(feedback, pingPong) {
  return pingPong
    ? {
        inL: 1,
        inR: 0,
        LL: 0,
        RR: 0,
        LR: feedback,
        RL: feedback,
        outLL: 1,
        outLR: 0,
        outRL: 0,
        outRR: 1
      }
    : {
        inL: 1,
        inR: 1,
        LL: feedback,
        RR: feedback,
        LR: 0,
        RL: 0,
        outLL: HALF,
        outLR: HALF,
        outRL: HALF,
        outRR: HALF
      }
}

// Mix 0–1 → доли чистого и обработанного звука внутри эффекта.
// Mix 0 — звук проходит насквозь чистым, 1 — только обработанный.
// Равная мощность (как у CrossFade в Tone.js): на середине громкость
// не проседает
export function mixGains(mix) {
  const angle = (mix * Math.PI) / 2
  return { dry: Math.cos(angle), wet: Math.sin(angle) }
}

// Сколько звучит хвост эффекта после отключения, в секундах
export function tailSeconds(type, settings, bpm = TEMPO.default) {
  if (type === 'reverb') return 1 + settings.decay * 3
  if (type === 'delay') {
    // эхо затухает до −60 дБ: feedback^n = 0.001
    const repeats =
      Math.log(0.001) / Math.log(Math.max(settings.feedback, 0.01))
    // Один повтор — самое длинное из двух времён при текущем темпе
    const period = Math.max(
      noteSeconds(settings.timeL ?? '2n', bpm),
      noteSeconds(settings.timeR ?? '2n', bpm)
    )
    return Math.min(16, period * Math.ceil(repeats) + 0.5)
  }
  return 0.5
}
