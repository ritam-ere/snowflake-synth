// Звуковой движок: голоса по MIDI, инструменты, каналы, транспорт.
// Читает состояние ядра, но ничего в нём не меняет: интерфейс меняет
// состояние через редьюсер, а потом передаёт его сюда в update(state).

import * as Tone from 'tone'

import { loopLengthTicks, midiToEvents, parseMidi } from '../core/midi.js'
import { TEMPO } from '../core/tempo.js'
import { VOICE_IDS } from '../core/voices.js'
import { createEffect } from './effects.js'
import {
  EMPTY_GRAPH,
  MASTER,
  desiredGraph,
  diffGraph,
  endNode
} from './graph.js'
import { createInstrument } from './instruments.js'
import { createSampler } from './sampler.js'

import leadMidiUrl from '../data/midi/lead.mid'
import bassMidiUrl from '../data/midi/bass.mid'
import extraMidiUrl from '../data/midi/extra.mid'

const MIDI_URLS = { lead: leadMidiUrl, bass: bassMidiUrl, extra: extraMidiUrl }

// Плавность изменений, чтобы не было щелчков
const RAMP_SECONDS = 0.05
// Сколько ждать хвоста старого инструмента перед удалением
const DISPOSE_DELAY_MS = 3000
const SILENCE_DB = -80
// Общий запас громкости перед лимитером. С цепочками эффекты больше не
// добавляются поверх голоса, и стартовый звук стал примерно на 5 дБ тише,
// чем в первом модуле; +3 дБ возвращают большую часть (задача 2.2)
const OUTPUT_GAIN_DB = 3
// За сколько секунд темп доезжает до нового значения
const TEMPO_RAMP_SECONDS = 0.5

// Громкость голоса 0–100 → децибелы канала
export function volumeToDb(volume) {
  return volume <= 0 ? SILENCE_DB : Tone.gainToDb(volume / 100)
}

async function loadMidi(url) {
  const response = await fetch(url)
  return parseMidi(await response.arrayBuffer())
}

export function createEngine() {
  const voices = {}
  const listeners = new Set()
  // Подписчики на ноты (снегопад в панели слева)
  const noteListeners = new Set()
  // Длина круга мелодии в тиках — по ней конфетти знает начало круга
  let loopTicks = null
  // Звучащие эффекты: ключ экземпляра → эффект
  const instances = new Map()
  // Провода графа (голос / эффект → эффект / выход): ключ → Gain
  const edges = new Map()
  // Граф, который сейчас применён (см. graph.js)
  let applied = EMPTY_GRAPH
  let master = null
  // Вход общего выхода: запас громкости → лимитер
  let bus = null
  let meter = null
  let loading = null
  // Темп, который применён (или к которому едет транспорт)
  let tempo = null
  // Отложенный пересчёт Delay под новый темп
  let retime = null
  // Сэмплер (задача 3.2) и подписчики на его удары (знак на плашке)
  let sampler = null
  const hitListeners = new Set()

  // ---------- Статусы инструментов (для индикатора загрузки) ----------

  function setStatus(id, status, error = null) {
    voices[id].status = status
    voices[id].error = error
    listeners.forEach((listener) => listener(id, status, error))
  }

  function onStatus(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  // ---------- Ноты для визуализации ----------

  // Слушатель получает { voice, midi, velocity, bpm } в момент, когда
  // нота звучит: Tone.Draw переносит вызов из аудиопотока в кадр
  // анимации. Заглушённый голос нот не отдаёт
  function onNote(listener) {
    noteListeners.add(listener)
    return () => noteListeners.delete(listener)
  }

  function emitNote(id, event, time) {
    if (noteListeners.size === 0 || voices[id].channel.mute) return
    const note = {
      voice: id,
      midi: event.midi,
      velocity: event.velocity,
      bpm: Tone.getTransport().bpm.value
    }
    Tone.getDraw().schedule(() => {
      noteListeners.forEach((listener) => listener(note))
    }, time)
  }

  // ---------- Загрузка ----------

  async function build(state) {
    master = new Tone.Limiter(-1).toDestination()
    bus = new Tone.Gain(Tone.dbToGain(OUTPUT_GAIN_DB)).connect(master)

    sampler = createSampler({
      output: bus,
      getTempo: () => tempo ?? TEMPO.default,
      onHit: (id, first) =>
        hitListeners.forEach((listener) => listener(id, first))
    })
    // Сэмплер не должен ломать запуск мелодии: без него просто нет ударов
    const samplerLoaded = sampler.load().catch((error) => {
      console.error('Сэмплер не загрузился', error)
    })
    meter = new Tone.Meter({ normalRange: true, smoothing: 0.8 })
    master.connect(meter)

    const midis = await Promise.all(
      VOICE_IDS.map((id) => loadMidi(MIDI_URLS[id]))
    )
    const transport = Tone.getTransport()
    transport.bpm.value = midis[0].bpm
    transport.timeSignature = midis[0].timeSignature[0]

    const loads = VOICE_IDS.map((id, i) => {
      const midi = midis[i]
      const settings = state.voices[id]

      // Куда звучит канал (в выход или в эффекты), решает граф
      const channel = new Tone.Channel({
        volume: volumeToDb(settings.volume),
        mute: settings.volume <= 0,
        pan: settings.pan
      })

      const { instrument, loaded } = createInstrument(settings.instrument)
      instrument.connect(channel)

      // Колбэк берёт текущий инструмент голоса: после смены
      // инструмента новые ноты сразу играет новый
      const part = new Tone.Part(
        (time, event) => {
          voices[id].instrument.triggerAttackRelease(
            event.note,
            event.duration,
            time,
            event.velocity
          )
          emitNote(id, event, time)
        },
        midiToEvents(midi, transport.PPQ)
      )
      part.loop = true
      part.loopEnd = `${loopLengthTicks(midi, transport.PPQ)}i`
      loopTicks = loopLengthTicks(midi, transport.PPQ)
      part.start(0)

      voices[id] = {
        instrument,
        instrumentId: settings.instrument,
        requestedId: settings.instrument,
        channel,
        part,
        noteCount: midi.notes.length,
        status: 'loading',
        error: null
      }

      return loaded.then(() => setStatus(id, 'ready'))
    })

    await Promise.all([...loads, samplerLoaded])
  }

  function load(state) {
    if (!loading) loading = build(state)
    return loading
  }

  // ---------- Смена инструмента ----------

  // Пока грузится новый инструмент, играет прежний. Если за время загрузки
  // выбрали ещё один, устаревший результат выбрасывается
  async function switchInstrument(id, instrumentId) {
    const voice = voices[id]
    if (voice.requestedId === instrumentId) return

    voice.requestedId = instrumentId
    setStatus(id, 'loading')

    const { instrument, loaded } = createInstrument(instrumentId)

    try {
      await loaded
    } catch (error) {
      instrument?.dispose()
      if (voice.requestedId === instrumentId) {
        voice.requestedId = voice.instrumentId
        setStatus(id, 'error', error)
      }
      return
    }

    if (voice.requestedId !== instrumentId) {
      instrument.dispose()
      return
    }

    const old = voice.instrument
    instrument.connect(voice.channel)
    voice.instrument = instrument
    voice.instrumentId = instrumentId

    // Старый инструмент доигрывает хвосты нот и удаляется
    old.releaseAll?.()
    setTimeout(() => old.dispose(), DISPOSE_DELAY_MS)

    setStatus(id, 'ready')
  }

  // ---------- Эффекты и провода ----------
  // Экземпляр эффекта и провода между голосами, эффектами и выходом
  // (см. graph.js). Провод — Gain, который включается и выключается
  // плавно, без щелчка

  function addInstance(key, type, settings) {
    instances.set(key, createEffect(type, settings, tempo ?? TEMPO.default))
  }

  // Вход эффекта плавно закрывается, хвост доигрывает, затем dispose().
  // Промис — когда эффект замолчал совсем
  function removeInstance(key) {
    const effect = instances.get(key)
    if (!effect) return Promise.resolve()
    instances.delete(key)
    return effect.fadeOut()
  }

  function source(end) {
    const nodeId = endNode(end)
    if (nodeId) return instances.get(nodeId).output
    return voices[end.slice('voice:'.length)].channel
  }

  function target(end) {
    if (end === MASTER) return bus
    return instances.get(endNode(end)).input
  }

  function addEdge(key, { from, to, gain }) {
    const gate = new Tone.Gain(0)
    source(from).connect(gate)
    gate.connect(target(to))
    gate.gain.rampTo(gain, RAMP_SECONDS)
    edges.set(key, gate)
  }

  function updateEdge(key, { gain }) {
    edges.get(key)?.gain.rampTo(gain, RAMP_SECONDS)
  }

  // Провод убирается из таблицы сразу (на его месте может появиться
  // новый), а выключается, когда придёт время: сразу или после хвоста
  function removeEdge(key, after = Promise.resolve()) {
    const gate = edges.get(key)
    if (!gate) return
    edges.delete(key)
    after.then(() => {
      gate.gain.rampTo(0, RAMP_SECONDS)
      setTimeout(() => gate.dispose(), RAMP_SECONDS * 1000 + 100)
    })
  }

  // Пересобирает граф по состоянию: создаёт новое, обновляет параметры
  // и доли, плавно отключает лишнее. Остальное не трогает
  function syncGraph(state) {
    const desired = desiredGraph(state)
    const diff = diffGraph(applied, desired)

    // Удалённый эффект доигрывает хвост в те же провода, по которым
    // звучал, — их отключаем, только когда он замолчит
    const fading = new Map()
    diff.removeInstances.forEach((key) => {
      fading.set(key, removeInstance(key))
    })
    diff.removeEdges.forEach((key) => {
      const from = endNode(applied.edges.get(key).from)
      removeEdge(key, fading.get(from))
    })

    diff.addInstances.forEach((key) => {
      const { type, settings } = desired.instances.get(key)
      addInstance(key, type, settings)
    })
    diff.addEdges.forEach((key) => addEdge(key, desired.edges.get(key)))
    diff.updateInstances.forEach((key) => {
      instances.get(key).set(desired.instances.get(key).settings)
    })
    diff.updateEdges.forEach((key) => updateEdge(key, desired.edges.get(key)))

    applied = desired
  }

  // Что звучит сейчас — для debug-страницы и автотестов
  function graphInfo() {
    return { instances: [...instances.keys()], edges: [...edges.keys()] }
  }

  // ---------- Темп ----------

  // Ноты и такты стоят в тиках, поэтому мелодия сама идёт за темпом
  // транспорта, а высота нот не меняется. Во время игры темп доезжает
  // плавно; Delay переставляет время эха одним скачком, когда темп
  // доехал (плавный сдвиг времени задержки слышен как свист)
  function setTempo(bpm) {
    if (bpm === tempo) return
    tempo = bpm
    const transport = Tone.getTransport()

    clearTimeout(retime)
    const retimeAll = () => instances.forEach((fx) => fx.setTempo(bpm))

    if (transport.state === 'started') {
      transport.bpm.rampTo(bpm, TEMPO_RAMP_SECONDS)
      retime = setTimeout(retimeAll, TEMPO_RAMP_SECONDS * 1000)
    } else {
      transport.bpm.value = bpm
      retimeAll()
    }
  }

  // ---------- Синхронизация с состоянием ядра ----------

  function update(state) {
    // До окончания загрузки применять нечего: start() вызовет update сам
    if (!loading || !VOICE_IDS.every((id) => voices[id])) return

    VOICE_IDS.forEach((id) => {
      const voice = voices[id]
      if (!voice) return

      const settings = state.voices[id]

      voice.channel.mute = settings.volume <= 0
      voice.channel.volume.rampTo(volumeToDb(settings.volume), RAMP_SECONDS)
      voice.channel.pan.rampTo(settings.pan, RAMP_SECONDS)

      if (settings.instrument !== voice.requestedId) {
        switchInstrument(id, settings.instrument)
      }
    })

    setTempo(state.tempo)
    syncGraph(state)
  }

  // ---------- Транспорт ----------

  // Запуск по жесту пользователя (требование браузера)
  async function start(state) {
    await Tone.start()
    await load(state)
    update(state)
    Tone.getTransport().start('+0.05')
  }

  function stop() {
    Tone.getTransport().stop()
  }

  function isPlaying() {
    return Tone.getTransport().state === 'started'
  }

  // Позиция в цикле: «такт:доля»
  function position() {
    const [bar, beat] = String(Tone.getTransport().position).split(':')
    return `${(Number(bar) % 4) + 1}:${Number(beat) + 1}`
  }

  // Длина круга мелодии в долях (четвертях); null до загрузки
  function loopBeats() {
    return loopTicks ? loopTicks / Tone.getTransport().PPQ : null
  }

  // Позиция в долях такта (четвертях) «сейчас», без упреждения
  // планировщика — по ней снегопад шагает в такт; null, если стоит
  function beats() {
    const transport = Tone.getTransport()
    if (transport.state !== 'started') return null
    return transport.getTicksAtTime(Tone.immediate()) / transport.PPQ
  }

  // ---------- Сэмплер ----------
  // До загрузки звука нажатия ничего не делают

  function samplerPress(source) {
    sampler?.press(source)
  }

  function samplerRelease(source) {
    sampler?.release(source)
  }

  function samplerTap() {
    sampler?.tap()
  }

  // Слушатель получает id звука в момент удара и first — удар по
  // нажатию (а не повтор при удержании)
  function onSamplerHit(listener) {
    hitListeners.add(listener)
    return () => hitListeners.delete(listener)
  }

  // Уровень на выходе 0–1 (для индикатора)
  function level() {
    return meter ? meter.getValue() : 0
  }

  return {
    load,
    start,
    stop,
    update,
    onStatus,
    onNote,
    graphInfo,
    isPlaying,
    position,
    beats,
    loopBeats,
    level,
    samplerPress,
    samplerRelease,
    samplerTap,
    onSamplerHit,
    voices
  }
}
