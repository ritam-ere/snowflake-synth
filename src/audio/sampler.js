// Сэмплер (задача 3.2): ножницы, рваная бумага, бокалы.
//
// Удар звучит сразу по нажатию, без подтягивания к сетке. Пока держат —
// удары идут восьмыми в текущем темпе, считая от первого нажатия; у
// каждого удара свой случайный звук (core/sampler.js → nextSound).
// К эффектам сэмплер не подключается: звук идёт прямо в общий выход.
//
// Повторы планируются по часам звука, а не таймером: таймер раз в 20 мс
// только заглядывает на 60 мс вперёд и ставит удары, которые туда
// попадают. Так восьмые ровные, даже если вкладка занята. Отпустили —
// ещё не прозвучавшие удары снимаются.

import * as Tone from 'tone'

import { SAMPLER_IDS, SAMPLER_SOUNDS, nextSound } from '../core/sampler.js'
import { noteSeconds } from '../core/tempo.js'

const SAMPLES_URL = 'samples/'
// Общая громкость сэмплера относительно мелодии
const SAMPLER_LEVEL_DB = -4
const PUMP_MS = 20
const LOOKAHEAD_SECONDS = 0.06

export function createSampler({ output, getTempo, onHit }) {
  const buffers = {}
  const gains = {}
  const holders = new Set()
  const pending = new Set()
  let last = null
  let nextTime = null
  let timer = null
  let loaded = false

  SAMPLER_IDS.forEach((id) => {
    const sound = SAMPLER_SOUNDS[id]
    gains[id] = new Tone.Gain(
      Tone.dbToGain(sound.gainDb + SAMPLER_LEVEL_DB)
    ).connect(output)
  })

  function load() {
    return Promise.all(
      SAMPLER_IDS.map(
        (id) =>
          new Promise((resolve, reject) => {
            buffers[id] = new Tone.ToneAudioBuffer(
              SAMPLES_URL + SAMPLER_SOUNDS[id].file,
              resolve,
              reject
            )
          })
      )
    ).then(() => {
      loaded = true
    })
  }

  function step() {
    return noteSeconds('8n', getTempo())
  }

  // first — удар по нажатию, а не повтор при удержании
  function hit(time, first = false) {
    const id = nextSound(last)
    last = id
    const sound = SAMPLER_SOUNDS[id]
    const source = new Tone.ToneBufferSource(buffers[id]).connect(gains[id])
    if (sound.detune) source.playbackRate.value = 2 ** (sound.detune / 1200)
    const entry = { source, time }
    pending.add(entry)
    source.onended = () => {
      pending.delete(entry)
      source.dispose()
    }
    source.start(time, sound.offset)
    // Знак на плашке — ровно в момент удара
    Tone.getDraw().schedule(() => onHit?.(id, first), time)
  }

  function pump() {
    const horizon = Tone.immediate() + LOOKAHEAD_SECONDS
    while (holders.size > 0 && nextTime < horizon) {
      hit(nextTime)
      nextTime += step()
    }
  }

  // Нажали (мышью, пальцем или пробелом). source — кто держит: пока
  // держит хоть кто-то, идут повторы
  function press(source = 'pointer') {
    if (!loaded || holders.has(source)) return
    holders.add(source)
    if (holders.size > 1) return

    const now = Tone.immediate()
    hit(now, true)
    nextTime = now + step()
    clearInterval(timer)
    timer = setInterval(pump, PUMP_MS)
  }

  function release(source = 'pointer') {
    if (!holders.delete(source) || holders.size > 0) return
    clearInterval(timer)
    timer = null

    // Удары, поставленные наперёд и ещё не прозвучавшие, — снять
    const now = Tone.immediate()
    pending.forEach((entry) => {
      if (entry.time > now + 0.005) {
        entry.source.stop(now)
      }
    })
  }

  // Один удар без повтора (клавиатура на кнопке плашки)
  function tap() {
    if (!loaded) return
    hit(Tone.immediate(), true)
  }

  return { load, press, release, tap }
}
