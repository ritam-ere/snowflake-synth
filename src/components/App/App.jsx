import React, { useEffect, useReducer, useRef, useState } from 'react'

import { createEngine } from '../../audio/engine.js'

import { voicesThrough } from '../../core/chains.js'
import { createInitialState, reducer } from '../../core/state.js'
import { VOICE_IDS } from '../../core/voices.js'
import { DepositSpill } from '../Deposits/Deposits.jsx'
import LinkLayer from '../LinkLayer/LinkLayer.jsx'
import useLinkDrag from '../LinkLayer/useLinkDrag.js'
import NodeSpace from '../NodeSpace/NodeSpace.jsx'
import Shredder from '../Shredder/Shredder.jsx'
import { shred } from '../Shredder/shredder.js'
import SamplerTab from '../SamplerTab/SamplerTab.jsx'
import SnowflakePanel from '../SnowflakePanel/SnowflakePanel.jsx'
import StartOverlay from '../StartOverlay/StartOverlay.jsx'
import VoiceTab from '../VoiceTab/VoiceTab.jsx'
import { CELL, LINE, matLayout } from './matLayout.js'
import { loadPanelOpen, savePanelOpen } from './storage.js'
import useSurprise from './useSurprise.js'

// Корневой компонент: экран Starter из макета.
// Состояние проекта живёт здесь, в редьюсере ядра; компоненты получают
// его части и сообщают об изменениях через handleChange(property, value)
// или dispatch(action)
export default function App() {
  // Стартовое состояние — как в макете; свёрнутость панели браузер помнит
  const [state, dispatch] = useReducer(reducer, null, () =>
    reducer(createInitialState(), { type: 'SET_PANEL', open: loadPanelOpen() })
  )

  const panelOpen = state.layout.panelOpen
  useEffect(() => savePanelOpen(panelOpen), [panelOpen])

  // Коврик (задача 5.2): поле — целое число клеток, остаток уходит во
  // внешний отступ справа и снизу (matLayout.js). Размер клетки можно
  // временно задать в адресе, чтобы сравнить варианты: ?cell=40
  const cell = Number(new URLSearchParams(window.location.search).get('cell'))
  const cellSize = cell >= 16 && cell <= 96 ? cell : CELL
  const [screen, setScreen] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight
  }))
  useEffect(() => {
    function handleResize() {
      setScreen({ width: window.innerWidth, height: window.innerHeight })
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])
  const mat = matLayout(screen.width, screen.height, panelOpen, cellSize, LINE)
  const matStyle = {
    '--cell': `${cellSize}px`,
    '--mat-line-width': `${LINE}px`,
    '--snap-x': `${mat.snapX}px`,
    '--snap-y': `${mat.snapY}px`
  }

  // Звук: движок читает состояние ядра и пересобирает аудиограф
  // при каждом изменении. Браузер разрешает звук только после жеста
  // пользователя, поэтому до первого клика экран закрыт подсказкой
  const engine = useRef(null)
  if (!engine.current) engine.current = createEngine()
  const latest = useRef(state)
  latest.current = state

  // Surprise Me с плавным ходом ручек; клавиша R берёт свежую функцию
  const { surprise, release } = useSurprise(dispatch, latest)
  const surpriseRef = useRef(surprise)
  surpriseRef.current = surprise
  const [audio, setAudio] = useState('idle')

  useEffect(() => {
    engine.current.update(state)
  }, [state])

  // Протягивание связи голос → нода
  const { drag, startDrag, startChain } = useLinkDrag(
    dispatch,
    () => latest.current
  )
  useEffect(() => {
    document.body.classList.toggle('is-linking', Boolean(drag))
  }, [drag !== null])

  // Статусы загрузки инструментов голосов (точки в Dropdown)
  const [statuses, setStatuses] = useState({})
  useEffect(
    () =>
      engine.current.onStatus((id, status) =>
        setStatuses((prev) => ({ ...prev, [id]: status }))
      ),
    []
  )

  // Esc закрывает открытую плашку голоса
  const openVoice = state.ui.openVoice
  useEffect(() => {
    if (!openVoice) return
    function handleEscape(event) {
      if (event.key === 'Escape') dispatch({ type: 'OPEN_VOICE', voice: null })
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [openVoice])

  // Клавиши поля: R — Surprise Me; режим редактирования: F — войти / выйти, Esc — выйти,
  // Delete / Backspace — удалить выбранные ноды
  const editing = state.ui.editing
  // Шредеру при удалении с клавиатуры нужны свежие колонки и выбор
  const stateRef = useRef(state)
  stateRef.current = state
  useEffect(() => {
    function handleEditKeys(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      const typing = event.target.closest?.(
        'input, textarea, select, [contenteditable], [role="listbox"]'
      )
      if (typing) return

      if (event.code === 'KeyF') {
        dispatch({ type: 'SET_EDITING', on: !editing })
      } else if (event.code === 'KeyR') {
        // Surprise Me (задача 4.1): по физической клавише, и в русской
        // раскладке тоже
        surpriseRef.current()
      } else if (editing && event.key === 'Escape') {
        dispatch({ type: 'SET_EDITING', on: false })
      } else if (
        editing &&
        (event.key === 'Delete' || event.key === 'Backspace')
      ) {
        event.preventDefault()
        shred(stateRef.current.ui.selected, stateRef.current.layout.columns)
        dispatch({ type: 'DELETE_SELECTED' })
      }
    }
    window.addEventListener('keydown', handleEditKeys)
    return () => window.removeEventListener('keydown', handleEditKeys)
  }, [editing])

  // Темп с клавиатуры: − медленнее, = быстрее (по физическим клавишам,
  // поэтому работает и в русской раскладке). Удержание повторяет шаг
  useEffect(() => {
    const STEPS = {
      Minus: -1,
      NumpadSubtract: -1,
      Equal: 1,
      NumpadAdd: 1
    }
    function handleTempoKeys(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const by = STEPS[event.code]
      if (!by) return
      const typing = event.target.closest?.(
        'input, textarea, select, [contenteditable], [role="listbox"]'
      )
      if (typing) return
      event.preventDefault()
      dispatch({ type: 'NUDGE_TEMPO', by })
    }
    window.addEventListener('keydown', handleTempoKeys)
    return () => window.removeEventListener('keydown', handleTempoKeys)
  }, [])

  // Сэмплер с клавиатуры: пробел — удар, удержание — восьмые. Пробел не
  // должен заодно нажимать кнопку в фокусе и прокручивать страницу; в
  // полях и открытых списках он работает как обычно
  useEffect(() => {
    function isTyping(event) {
      return event.target.closest?.(
        'input, textarea, select, [contenteditable], [role="listbox"], [aria-haspopup]'
      )
    }
    function handleDown(event) {
      if (event.code !== 'Space') return
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event)) {
        return
      }
      event.preventDefault()
      if (!event.repeat) engine.current.samplerPress('key')
    }
    function handleUp(event) {
      if (event.code !== 'Space') return
      if (!isTyping(event)) event.preventDefault()
      engine.current.samplerRelease('key')
    }
    function handleBlur() {
      engine.current.samplerRelease('key')
    }
    window.addEventListener('keydown', handleDown)
    window.addEventListener('keyup', handleUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleDown)
      window.removeEventListener('keyup', handleUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [])

  // Вызывается прямо в обработчике жеста: Tone.start() внутри
  // должен успеть выполниться, пока жест «свежий» (важно для Safari)
  const started = useRef(false)
  function startAudio() {
    if (started.current) return
    started.current = true
    setAudio('loading')
    engine.current
      .start(latest.current)
      .then(() => setAudio('playing'))
      .catch((error) => {
        console.error(error)
        setAudio('error')
      })
  }

  // Клавиатура тоже жест: Enter, Space или любая клавиша до старта
  const startRef = useRef(startAudio)
  startRef.current = startAudio
  useEffect(() => {
    function handleKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      startRef.current()
    }
    window.addEventListener('keydown', handleKey)

    window.snowflake = {
      engine: engine.current,
      get state() {
        return latest.current
      },
      dispatch
    }
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  // Режим связей: цепочки, по которым проходит открытый голос
  const voiceChains = openVoice
    ? state.chains.filter((c) =>
        voicesThrough(state, c.from).includes(openVoice)
      )
    : []

  // Пользователь крутит ручку сам — если она едет после сюрприза, ход
  // этой ручки останавливается
  function handleChange(property, value) {
    release(property)
    dispatch({ type: 'CHANGE', property, value })
  }

  return (
    <main className="App" style={matStyle}>
      <SnowflakePanel
        engine={engine.current}
        open={panelOpen}
        cell={cellSize}
        line={LINE}
        handleToggle={() => dispatch({ type: 'SET_PANEL', open: !panelOpen })}
      />

      <div className="App-music">
        <div className="App-voices">
          {VOICE_IDS.map((id) => (
            <VoiceTab
              key={id}
              id={id}
              settings={state.voices[id]}
              open={state.ui.openVoice === id}
              status={statuses[id]}
              handleChange={handleChange}
              handleOpen={(voice) => dispatch({ type: 'OPEN_VOICE', voice })}
              handleLinkStart={startDrag}
              linking={drag?.voice === id}
            />
          ))}
          <SamplerTab engine={engine.current} />
        </div>

        <NodeSpace
          state={state}
          drag={drag}
          startChain={startChain}
          beats={engine.current.beats}
          dispatch={dispatch}
          handleChange={handleChange}
          handleSurprise={surprise}
        />
      </div>
      <LinkLayer
        chains={voiceChains}
        drag={drag}
        voice={state.ui.openVoice}
        tempo={state.tempo}
      />
      <Shredder />
      <DepositSpill />
      <StartOverlay status={audio} handleStart={startAudio} />
    </main>
  )
}
