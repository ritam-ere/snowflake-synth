// Фабрики семи эффектов (раздел 9 ТЗ).
//
// Эффект стоит в цепочке: весь звук проходит через него, а Mix делит
// его на чистую и обработанную части (mapping.js → mixGains). Сама
// обработка работает на 100% wet. Схема одного экземпляра:
//
//   input ─┬─ dry (чистый)                     ─┬─ output
//          └─ wet (обработанный) → обработка  ─┘
//
// Что приходит на input и куда уходит output, решает граф (graph.js)
//
// createEffect(type, settings, bpm) возвращает
//   { input, output, set(settings), setTempo(bpm), fadeOut(), dispose() }

import * as Tone from 'tone'

import { TEMPO, noteSeconds } from '../core/tempo.js'
import {
  delayGains,
  distortionAmount,
  reverbRoomSize,
  combFeedbacks,
  COMB_DELAYS,
  mixGains,
  tailSeconds
} from './mapping.js'

// Плавность изменений, чтобы не было щелчков
const RAMP = 0.05

function ramp(param, value) {
  param.rampTo(value, RAMP)
}

// ---------- Отдельные эффекты ----------
// Каждая функция получает вход обработки (send), выход (output), настройки и темп,
// строит цепочку между ними и возвращает { set(settings), nodes } и, если
// эффект зависит от темпа, setTempo(bpm)

// Reverb по схеме JCReverb из Tone.js, но на встроенных узлах Web Audio.
// В Tone гребёнки — AudioWorklet на JavaScript, сэмпл за сэмплом: 12
// таких reverb (48 гребёнок) и цепочка из нескольких reverb подряд
// перегружали звуковой поток, и страница зависала насовсем. Здесь
// гребёнка — DelayNode с петлёй обратной связи через Gain, звук тот же.
//
//   send → моно ×2 → allpass 347 → 113 → 37 Гц ─┬─ гребёнки 1, 2 → левый
//                                                └─ гребёнки 3, 4 → правый
function reverb(send, output, settings) {
  // В JCReverb левый и правый каналы складываются на входе allpass
  const mono = new Tone.Mono()
  const sum = new Tone.Gain(2)
  const allpass = [347, 113, 37].map(
    (frequency) => new Tone.Filter({ type: 'allpass', frequency, rolloff: -12 })
  )
  const merge = new Tone.Merge()
  // JCReverb заметно громче входа — выравниваем с остальными эффектами
  const trim = new Tone.Gain(Tone.dbToGain(-9))

  const feedbacks = combFeedbacks(reverbRoomSize(settings.decay))
  const combs = COMB_DELAYS.map((delayTime, i) => {
    const line = new Tone.Delay({ delayTime, maxDelay: 0.1 })
    const loop = new Tone.Gain(feedbacks[i])
    line.connect(loop)
    loop.connect(line)
    return { line, loop }
  })

  send.chain(mono, sum, ...allpass)
  const last = allpass.at(-1)
  combs.forEach(({ line }, i) => {
    last.connect(line)
    line.connect(merge, 0, i < 2 ? 0 : 1)
  })
  merge.chain(trim, output)

  return {
    nodes: [
      mono,
      sum,
      ...allpass,
      ...combs.flatMap(({ line, loop }) => [line, loop]),
      merge,
      trim
    ],
    set: (s) => {
      const next = combFeedbacks(reverbRoomSize(s.decay))
      combs.forEach(({ loop }, i) => ramp(loop.gain, next[i]))
    }
  }
}

// Свой стерео-дилей: две линии задержки с разным временем слева и справа.
// Ping-Pong yes — эхо прыгает между ушами (левая линия слева, правая справа,
// повторы перекрёстно). Ping-Pong no — каждое эхо звучит в обоих ушах
function delay(send, output, settings, bpm) {
  const mono = new Tone.Mono()
  // Самое длинное эхо — 1/2 при 60 BPM, ровно 2 с; запас на округление
  const lineL = new Tone.Delay({ maxDelay: 2.5 })
  const lineR = new Tone.Delay({ maxDelay: 2.5 })
  // Выход каждой линии: через него идут и звук, и обратная связь.
  // Его приглушают на время смены Time L/R, чтобы не было «чирика»
  const tapL = new Tone.Gain(1)
  const tapR = new Tone.Gain(1)
  const merge = new Tone.Merge()

  const gains = {}
  Object.keys(delayGains(0, true)).forEach((key) => {
    gains[key] = new Tone.Gain(0)
  })

  send.connect(mono)
  mono.connect(gains.inL)
  mono.connect(gains.inR)
  gains.inL.connect(lineL)
  gains.inR.connect(lineR)
  lineL.connect(tapL)
  lineR.connect(tapR)

  // Обратная связь: каждая линия в себя или в соседнюю
  tapL.connect(gains.LL)
  gains.LL.connect(lineL)
  tapR.connect(gains.RR)
  gains.RR.connect(lineR)
  tapL.connect(gains.LR)
  gains.LR.connect(lineR)
  tapR.connect(gains.RL)
  gains.RL.connect(lineL)

  // Раскладка по ушам
  tapL.connect(gains.outLL)
  tapL.connect(gains.outLR)
  tapR.connect(gains.outRL)
  tapR.connect(gains.outRR)
  gains.outLL.connect(merge, 0, 0)
  gains.outRL.connect(merge, 0, 0)
  gains.outLR.connect(merge, 0, 1)
  gains.outRR.connect(merge, 0, 1)
  merge.connect(output)

  const times = { L: null, R: null }
  let tempo = bpm
  let current = settings

  // Время меняется скачком, но под приглушённым выходом линии:
  // плавный сдвиг времени задержки слышен как резкий свист, который
  // потом ещё и повторяется обратной связью
  function setTime(side, line, tap, value, instant) {
    const seconds = noteSeconds(value, tempo)
    if (times[side] === seconds) return
    times[side] = seconds

    if (instant) {
      line.delayTime.value = seconds
      return
    }

    const now = Tone.now()
    tap.gain.cancelScheduledValues(now)
    tap.gain.setValueAtTime(tap.gain.getValueAtTime(now), now)
    tap.gain.linearRampToValueAtTime(0, now + 0.03)
    line.delayTime.setValueAtTime(seconds, now + 0.035)
    tap.gain.setValueAtTime(0, now + 0.04)
    tap.gain.linearRampToValueAtTime(1, now + 0.12)
  }

  function set(s, instant = false) {
    current = s
    const values = delayGains(s.feedback, s.pingPong)
    Object.entries(values).forEach(([key, value]) => {
      if (instant) gains[key].gain.value = value
      else ramp(gains[key].gain, value)
    })
    // Время — в долях такта при текущем темпе
    setTime('L', lineL, tapL, s.timeL, instant)
    setTime('R', lineR, tapR, s.timeR, instant)
  }

  // Новый темп: те же доли такта, но другие секунды. Смена — тем же
  // скачком под приглушённым выходом, что и при выборе Time
  function setTempo(next) {
    tempo = next
    setTime('L', lineL, tapL, current.timeL, false)
    setTime('R', lineR, tapR, current.timeR, false)
  }

  set(settings, true)

  return {
    nodes: [mono, lineL, lineR, tapL, tapR, merge, ...Object.values(gains)],
    set,
    setTempo
  }
}

function chorus(send, output, settings) {
  const fx = new Tone.Chorus({
    frequency: settings.rate,
    depth: settings.depth,
    type: settings.wave,
    delayTime: 6,
    spread: 180,
    wet: 1
  }).start()
  send.chain(fx, output)

  return {
    nodes: [fx],
    set: (s) => {
      ramp(fx.frequency, s.rate)
      fx.depth = s.depth
      if (fx.type !== s.wave) fx.type = s.wave
    }
  }
}

// Мягкий перегруз и лоу-пасс фильтр «Tone» после него
function distortion(send, output, settings) {
  const fx = new Tone.Distortion({
    distortion: distortionAmount(settings.drive),
    oversample: '2x',
    wet: 1
  })
  const filter = new Tone.Filter({
    type: 'lowpass',
    frequency: settings.tone,
    rolloff: -12
  })
  // Перегруз громче исходника — выравниваем
  const trim = new Tone.Gain(Tone.dbToGain(-9))
  send.chain(fx, filter, trim, output)

  let drive = settings.drive

  return {
    nodes: [fx, filter, trim],
    set: (s) => {
      // Кривая перегруза пересчитывается целиком, поэтому меняем её
      // только когда Drive действительно изменился
      if (s.drive !== drive) {
        fx.distortion = distortionAmount(s.drive)
        drive = s.drive
      }
      ramp(filter.frequency, s.tone)
    }
  }
}

// Phaser в духе Phase 72: 4 ступени, умеренный Q
function phaser(send, output, settings) {
  const fx = new Tone.Phaser({
    frequency: settings.freq,
    octaves: settings.oct,
    stages: 4,
    Q: 5,
    baseFrequency: 400,
    wet: 1
  })
  send.chain(fx, output)

  return {
    nodes: [fx],
    set: (s) => {
      ramp(fx.frequency, s.freq)
      if (fx.octaves !== s.oct) fx.octaves = s.oct
    }
  }
}

function vibrato(send, output, settings) {
  const fx = new Tone.Vibrato({
    maxDelay: 0.012,
    frequency: settings.rate,
    depth: settings.depth,
    wet: 1
  })
  send.chain(fx, output)

  return {
    nodes: [fx],
    set: (s) => {
      ramp(fx.frequency, s.rate)
      ramp(fx.depth, s.depth)
    }
  }
}

function pitchShift(send, output, settings) {
  const fx = new Tone.PitchShift({
    pitch: settings.interval,
    windowSize: 0.08,
    wet: 1
  })
  send.chain(fx, output)

  return {
    nodes: [fx],
    set: (s) => {
      if (fx.pitch !== s.interval) fx.pitch = s.interval
    }
  }
}

const FACTORIES = {
  reverb,
  delay,
  chorus,
  distortion,
  phaser,
  vibrato,
  pitchShift
}

// ---------- Экземпляр эффекта ----------

export function createEffect(type, settings, bpm = TEMPO.default) {
  const factory = FACTORIES[type]
  if (!factory) throw new Error(`Нет эффекта «${type}»`)

  const gains = mixGains(settings.mix)
  const input = new Tone.Gain(1)
  const dry = new Tone.Gain(gains.dry)
  const send = new Tone.Gain(gains.wet)
  const output = new Tone.Gain(1)
  input.connect(dry)
  dry.connect(output)
  input.connect(send)
  const effect = factory(send, output, settings, bpm)

  let current = settings
  let tempo = bpm
  let disposed = false

  function set(next) {
    if (disposed) return
    current = next
    const levels = mixGains(next.mix)
    ramp(dry.gain, levels.dry)
    ramp(send.gain, levels.wet)
    effect.set(next)
  }

  function setTempo(next) {
    if (disposed || next === tempo) return
    tempo = next
    effect.setTempo?.(next)
  }

  // Отключение без щелчка: вход плавно закрывается, хвост
  // (эхо, реверберация) доигрывает, затем узлы освобождаются.
  // Промис — когда эффект замолчал совсем (по нему движок отключает
  // провода, по которым уходил хвост)
  function fadeOut() {
    if (disposed) return Promise.resolve()

    ramp(input.gain, 0)
    const tail = tailSeconds(type, current, tempo)

    return new Promise((resolve) => {
      setTimeout(() => {
        output.gain.rampTo(0, 0.3)
        setTimeout(() => {
          dispose()
          resolve()
        }, 400)
      }, tail * 1000)
    })
  }

  function dispose() {
    if (disposed) return
    disposed = true
    ;[input, dry, send, ...effect.nodes, output].forEach((node) =>
      node.dispose()
    )
  }

  return { type, input, output, set, setTempo, fadeOut, dispose }
}
