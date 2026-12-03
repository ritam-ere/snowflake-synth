// Ядро: состояние проекта и все действия над ним (разделы 3, 7, 8 ТЗ).
// Чистые функции: состояние не изменяется, каждое действие возвращает новое.
// Ни React, ни Tone.js здесь не используются.

import {
  EFFECTS,
  EFFECT_TYPES,
  defaultSettings,
  normalizeParam
} from './effects.js'
import { canChain, isChained } from './chains.js'
import {
  pickTypes,
  seededRandom,
  shuffleSound,
  shuffleVoices
} from './surprise.js'
import { TEMPO, clampTempo } from './tempo.js'
import { VOICES, VOICE_IDS, normalizeVoiceSetting } from './voices.js'

export const MAX_NODES = 12
export const COLUMNS_PANEL_OPEN = 4
export const COLUMNS_PANEL_CLOSED = 5
// Между карточками в колонке — одна клетка коврика (задача 5.3)
export const COLUMN_GAP = 1
// Сколько колонок бывает: от одной до шести (по ширине окна)
export const MAX_COLUMNS = 6

// ---------- Создание ----------

function createNode(id, type, overrides = {}) {
  return { id, type, settings: { ...defaultSettings(type), ...overrides } }
}

// Mix стартовых эффектов. Звук голоса делится между его эффектами, и
// при Mix 0.4 каждого эффекта в сумме слышно меньше, чем до цепочек;
// 0.6 возвращает стартовому звуку прежнюю «влажность» (задача 2.2)
const STARTER_MIX = 0.6

// Стартовое состояние — как в макете Starter:
// Vibrato → все голоса, Delay → lead + extra, Reverb → bass, Reverb → extra
export function createInitialState() {
  const voices = {}

  VOICE_IDS.forEach((id) => {
    voices[id] = { ...VOICES[id].defaults }
  })

  return {
    // Темп мелодии, BPM (60–140)
    tempo: TEMPO.default,
    voices,
    nodes: {
      n1: createNode('n1', 'vibrato', { mix: STARTER_MIX }),
      n2: createNode('n2', 'delay', { mix: STARTER_MIX }),
      n3: createNode('n3', 'reverb', { mix: STARTER_MIX }),
      n4: createNode('n4', 'reverb', { mix: STARTER_MIX })
    },
    links: [
      { voice: 'lead', node: 'n1' },
      { voice: 'bass', node: 'n1' },
      { voice: 'extra', node: 'n1' },
      { voice: 'lead', node: 'n2' },
      { voice: 'extra', node: 'n2' },
      { voice: 'bass', node: 'n3' },
      { voice: 'extra', node: 'n4' }
    ],
    // Цепочки эффект → эффект (core/chains.js); на старте их нет
    chains: [],
    layout: {
      panelOpen: true,
      columns: [['n1'], ['n2'], ['n3'], ['n4']],
      // Счётчик для раскладки новых нод по колонкам по кругу
      cursor: 4
    },
    // editing — режим редактирования (Edit / F), selected — выбранные ноды
    ui: { openVoice: null, editing: false, selected: [] },
    nextId: 5
  }
}

// ---------- Селекторы ----------

export function nodeCount(state) {
  return Object.keys(state.nodes).length
}

export function canAddNodes(state) {
  return nodeCount(state) < MAX_NODES
}

export function isLinked(state, voice, nodeId) {
  return state.links.some((l) => l.voice === voice && l.node === nodeId)
}

// Голоса, подключённые к ноде, в постоянном порядке lead → bass → extra
export function voicesOfNode(state, nodeId) {
  return VOICE_IDS.filter((voice) => isLinked(state, voice, nodeId))
}

export function nodesOfVoice(state, voice) {
  return state.links.filter((l) => l.voice === voice).map((l) => l.node)
}

// Колонка, в которую попадёт следующая новая нода
export function nextColumnIndex(state) {
  return state.layout.cursor % state.layout.columns.length
}

// Высота колонки в клетках коврика: карточки и клетка между ними
export function columnHeight(state, column) {
  const heights = column.map((id) => EFFECTS[state.nodes[id].type].cells)
  const gaps = Math.max(0, column.length - 1) * COLUMN_GAP
  return heights.reduce((sum, h) => sum + h, 0) + gaps
}

// ---------- Действия ----------

function addNodes(state, types) {
  const valid = (types || []).filter((t) => EFFECT_TYPES.includes(t))
  const room = MAX_NODES - nodeCount(state)
  const toAdd = valid.slice(0, Math.max(0, room))

  if (toAdd.length === 0) return state

  const nodes = { ...state.nodes }
  const columns = state.layout.columns.map((c) => [...c])
  let { cursor } = state.layout
  let { nextId } = state

  toAdd.forEach((type) => {
    const id = `n${nextId++}`
    nodes[id] = createNode(id, type)
    columns[cursor % columns.length].push(id)
    cursor++
  })

  return {
    ...state,
    nodes,
    layout: { ...state.layout, columns, cursor },
    nextId
  }
}

function moveNode(state, nodeId, toColumn, toIndex) {
  const { columns } = state.layout

  if (!state.nodes[nodeId]) return state
  if (toColumn < 0 || toColumn >= columns.length) return state

  const next = columns.map((c) => c.filter((id) => id !== nodeId))
  const target = next[toColumn]
  const index = Math.min(Math.max(0, toIndex ?? target.length), target.length)
  target.splice(index, 0, nodeId)

  return { ...state, layout: { ...state.layout, columns: next } }
}

function link(state, voice, nodeId) {
  if (!VOICES[voice] || !state.nodes[nodeId]) return state
  if (isLinked(state, voice, nodeId)) return state

  return { ...state, links: [...state.links, { voice, node: nodeId }] }
}

function unlink(state, voice, nodeId) {
  if (!isLinked(state, voice, nodeId)) return state

  return {
    ...state,
    links: state.links.filter((l) => !(l.voice === voice && l.node === nodeId))
  }
}

// Цепочка эффект → эффект: только если не сам с собой, не повтор и не
// замыкает круг (core/chains.js)
function chain(state, from, to) {
  if (!canChain(state, from, to)) return state
  return { ...state, chains: [...state.chains, { from, to }] }
}

function unchain(state, from, to) {
  if (!isChained(state, from, to)) return state
  return {
    ...state,
    chains: state.chains.filter((c) => !(c.from === from && c.to === to))
  }
}

function setParam(state, nodeId, param, value) {
  const node = state.nodes[nodeId]
  if (!node) return state

  const normalized = normalizeParam(node.type, param, value)
  if (normalized === undefined) return state
  if (node.settings[param] === normalized) return state

  return {
    ...state,
    nodes: {
      ...state.nodes,
      [nodeId]: {
        ...node,
        settings: { ...node.settings, [param]: normalized }
      }
    }
  }
}

function setVoice(state, voice, key, value) {
  const normalized = normalizeVoiceSetting(voice, key, value)
  if (normalized === undefined) return state
  if (state.voices[voice][key] === normalized) return state

  return {
    ...state,
    voices: {
      ...state.voices,
      [voice]: { ...state.voices[voice], [key]: normalized }
    }
  }
}

// Карточки из лишних колонок по одной уходят в конец самой короткой
// из оставшихся (при равенстве — в левую)
function mergeInto(state, columns, extra) {
  extra.forEach((id) => {
    let shortest = 0
    columns.forEach((column, i) => {
      if (
        columnHeight(state, column) < columnHeight(state, columns[shortest])
      ) {
        shortest = i
      }
    })
    columns[shortest].push(id)
  })
  return columns
}

// Число колонок по ширине поля (задача 5.3): узкое окно — меньше
// колонок, карточки из лишних уходят в самые короткие; широкое — новые
// колонки появляются пустыми
function setColumnCount(state, count) {
  if (typeof count !== 'number' || !Number.isFinite(count)) return state
  const target = Math.min(MAX_COLUMNS, Math.max(1, Math.round(count)))
  const { layout } = state
  if (layout.columns.length === target) return state

  let columns = layout.columns.map((c) => [...c])
  if (columns.length < target) {
    while (columns.length < target) columns.push([])
  } else {
    const extra = columns.slice(target).flat()
    columns = mergeInto(state, columns.slice(0, target), extra)
  }

  return { ...state, layout: { ...layout, columns } }
}

// Сворачивание панели: 4 → 5 колонок, пятая появляется пустой.
// Разворачивание: 5 → 4, ноды из пятой колонки по одной уходят
// в конец самой короткой колонки (при равенстве — в левую)
function setPanel(state, open) {
  const { layout } = state
  if (layout.panelOpen === open) return state

  let columns = layout.columns.map((c) => [...c])

  if (!open) {
    while (columns.length < COLUMNS_PANEL_CLOSED) columns.push([])
  } else {
    const extra = columns.slice(COLUMNS_PANEL_OPEN).flat()
    columns = mergeInto(state, columns.slice(0, COLUMNS_PANEL_OPEN), extra)
  }

  return {
    ...state,
    layout: { ...layout, panelOpen: open, columns }
  }
}

function openVoice(state, voice) {
  const next = voice && VOICES[voice] ? voice : null
  if (state.ui.openVoice === next) return state

  return { ...state, ui: { ...state.ui, openVoice: next } }
}

// ---------- Режим редактирования ----------

// Вход и выход из режима Edit; при выходе выбор сбрасывается
function setEditing(state, on) {
  const editing = Boolean(on)
  if (state.ui.editing === editing) return state

  return { ...state, ui: { ...state.ui, editing, selected: [] } }
}

// Отметить ноду для удаления или снять отметку (только в режиме Edit)
function toggleSelected(state, nodeId) {
  if (!state.ui.editing || !state.nodes[nodeId]) return state

  const { selected } = state.ui
  const next = selected.includes(nodeId)
    ? selected.filter((id) => id !== nodeId)
    : [...selected, nodeId]
  return { ...state, ui: { ...state.ui, selected: next } }
}

// Удалить ноды вместе с их связями и местами в колонках
function deleteNodes(state, nodeIds) {
  const gone = new Set((nodeIds || []).filter((id) => state.nodes[id]))
  if (gone.size === 0) return state

  const nodes = Object.fromEntries(
    Object.entries(state.nodes).filter(([id]) => !gone.has(id))
  )
  return {
    ...state,
    nodes,
    links: state.links.filter((l) => !gone.has(l.node)),
    // Цепочка через удалённый эффект рвётся: соседи не соединяются сами
    chains: state.chains.filter((c) => !gone.has(c.from) && !gone.has(c.to)),
    layout: {
      ...state.layout,
      columns: state.layout.columns.map((c) => c.filter((id) => !gone.has(id)))
    },
    ui: {
      ...state.ui,
      selected: state.ui.selected.filter((id) => !gone.has(id))
    }
  }
}

// Delete в режиме Edit: удалить выбранные ноды и выйти из режима
function deleteSelected(state) {
  if (state.ui.selected.length === 0) return state
  return setEditing(deleteNodes(state, state.ui.selected), false)
}

// Темп: целое число BPM в пределах 60–140 (core/tempo.js)
function setTempo(state, bpm) {
  const tempo = clampTempo(bpm)
  if (tempo === null || tempo === state.tempo) return state
  return { ...state, tempo }
}

// Клавиши − и =: темп на шаг медленнее / быстрее
function nudgeTempo(state, by) {
  if (typeof by !== 'number') return state
  return setTempo(state, state.tempo + by)
}

// Surprise Me (задача 4.1, core/surprise.js): новые ручки и связи для
// всех карточек, новые инструменты и громкость голосов; на пустое поле
// сначала ложатся 3–4 эффекта. seed —
// число-зерно случайности: один seed — один и тот же сюрприз
function surprise(state, seed) {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) return state
  const random = seededRandom(seed)
  const filled =
    nodeCount(state) === 0 ? addNodes(state, pickTypes(random)) : state
  return shuffleVoices(shuffleSound(filled, random), random)
}

// Reset All: на поле не остаётся ни одного эффекта — чистый звук.
// Голоса и их настройки не меняются; новые ноды снова ложатся
// с первой колонки. Режим Edit после сброса выключается
function resetNodes(state) {
  const cleared = deleteNodes(state, Object.keys(state.nodes))
  return setEditing(
    { ...cleared, layout: { ...cleared.layout, cursor: 0 } },
    false
  )
}

// Контракт контролов из synth-controls: handleChange(property, value),
// где property — путь в состоянии массивом
function change(state, property, value) {
  if (!Array.isArray(property)) return state

  const [root, id, key, param] = property

  if (root === 'tempo' && property.length === 1) {
    return setTempo(state, value)
  }

  if (root === 'voices' && property.length === 3) {
    return setVoice(state, id, key, value)
  }

  if (root === 'nodes' && key === 'settings' && property.length === 4) {
    return setParam(state, id, param, value)
  }

  return state
}

export function reducer(state, action) {
  switch (action.type) {
    case 'ADD_NODES':
      return addNodes(state, action.types)
    case 'MOVE_NODE':
      return moveNode(state, action.nodeId, action.toColumn, action.toIndex)
    case 'LINK':
      return link(state, action.voice, action.nodeId)
    case 'UNLINK':
      return unlink(state, action.voice, action.nodeId)
    case 'CHAIN':
      return chain(state, action.from, action.to)
    case 'UNCHAIN':
      return unchain(state, action.from, action.to)
    case 'SET_PARAM':
      return setParam(state, action.nodeId, action.param, action.value)
    case 'SET_VOICE':
      return setVoice(state, action.voice, action.key, action.value)
    case 'SET_PANEL':
      return setPanel(state, action.open)
    case 'SET_COLUMN_COUNT':
      return setColumnCount(state, action.count)
    case 'OPEN_VOICE':
      return openVoice(state, action.voice)
    case 'CHANGE':
      return change(state, action.property, action.value)
    case 'SET_EDITING':
      return setEditing(state, action.on)
    case 'TOGGLE_SELECTED':
      return toggleSelected(state, action.nodeId)
    case 'DELETE_NODES':
      return deleteNodes(state, action.nodeIds)
    case 'DELETE_SELECTED':
      return deleteSelected(state)
    case 'RESET_NODES':
      return resetNodes(state)
    case 'SET_TEMPO':
      return setTempo(state, action.bpm)
    case 'NUDGE_TEMPO':
      return nudgeTempo(state, action.by)
    case 'SURPRISE':
      return surprise(state, action.seed)
    case 'SET_MANY':
      // Несколько изменений handleChange одним действием — ход ручек
      // после Surprise Me (задача 4.2, core/glide.js)
      return (action.changes || []).reduce(
        (next, { property, value }) => change(next, property, value),
        state
      )
    default:
      return state
  }
}
