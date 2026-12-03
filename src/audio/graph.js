// Синхронизация аудиографа с состоянием ядра (задачи 1.5 и 2.2).
// Чистые функции без звука: по состоянию считают, какие эффекты и связи
// нужно создать, обновить и удалить. Их проверяют тесты.
//
// Граф из двух частей:
//   экземпляры — сами эффекты, по одному на ноду;
//   связи      — провода между ними со своей громкостью (gain).
//
// Звук идёт по связям по очереди: голос → эффект → эффект → выход.
// Конец провода — голос (voice:lead), эффект (node:n1) или выход (master):
//   голос без связей звучит прямо в выход, как без эффектов;
//   голос со связями звучит только через свои эффекты;
//   эффект без цепочек дальше отдаёт звук в выход.
// Если звук расходится на несколько веток, каждая получает свою долю
// (1/N), чтобы громкость не росла; встретившись, ветки снова дают целое.
//
// Эффект создаётся, только если до него доходит хоть один голос: напрямую
// или по цепочке. Голоса, вошедшие в эффект, дальше идут вместе, поэтому
// и Distortion теперь один на всю сумму голосов.
// Порядок нод в колонках на звук не влияет — важны только связи.

export const MASTER = 'master'

export const voiceEnd = (voice) => `voice:${voice}`
export const nodeEnd = (nodeId) => `node:${nodeId}`

export function edgeKey(from, to) {
  return `${from}>${to}`
}

// Ноды, до которых доходит звук хоть одного голоса
function soundingNodes(state) {
  const sounding = new Set()
  const stack = state.links
    .filter((l) => state.nodes[l.node])
    .map((l) => l.node)

  while (stack.length > 0) {
    const id = stack.pop()
    if (sounding.has(id)) continue
    sounding.add(id)
    state.chains.forEach((c) => {
      if (c.from === id && state.nodes[c.to]) stack.push(c.to)
    })
  }

  return sounding
}

// Желаемый граф:
//   instances: id ноды → { type, settings }
//   edges:     ключ связи → { from, to, gain }
export function desiredGraph(state) {
  const instances = new Map()
  const edges = new Map()
  const sounding = soundingNodes(state)

  function fanOut(from, targets) {
    if (targets.length === 0) {
      edges.set(edgeKey(from, MASTER), { from, to: MASTER, gain: 1 })
      return
    }
    const gain = 1 / targets.length
    targets.forEach((to) => edges.set(edgeKey(from, to), { from, to, gain }))
  }

  Object.keys(state.voices).forEach((voice) => {
    const targets = state.links
      .filter((l) => l.voice === voice && sounding.has(l.node))
      .map((l) => nodeEnd(l.node))
    fanOut(voiceEnd(voice), targets)
  })

  sounding.forEach((nodeId) => {
    const node = state.nodes[nodeId]
    instances.set(nodeId, { type: node.type, settings: node.settings })
    const targets = state.chains
      .filter((c) => c.from === nodeId && sounding.has(c.to))
      .map((c) => nodeEnd(c.to))
    fanOut(nodeEnd(nodeId), targets)
  })

  return { instances, edges }
}

export const EMPTY_GRAPH = { instances: new Map(), edges: new Map() }

// Id ноды, если конец связи — эффект
export function endNode(end) {
  return end.startsWith('node:') ? end.slice(5) : null
}

// Разница между тем, что звучит (applied), и тем, что нужно (desired).
// Настройки сравниваются по ссылке: редьюсер создаёт новый объект
// settings только когда параметр действительно изменился
export function diffGraph(applied, desired) {
  const addInstances = []
  const updateInstances = []
  const removeInstances = []
  const addEdges = []
  const updateEdges = []
  const removeEdges = []

  applied.instances.forEach((current, key) => {
    const next = desired.instances.get(key)
    if (!next || next.type !== current.type) removeInstances.push(key)
  })

  desired.instances.forEach((next, key) => {
    const current = applied.instances.get(key)
    if (!current || current.type !== next.type) addInstances.push(key)
    else if (current.settings !== next.settings) updateInstances.push(key)
  })

  // Связь пересоздаётся, если пересоздаётся эффект на одном из её концов
  const recreated = new Set(addInstances)
  const touchesRecreated = (edge) =>
    recreated.has(endNode(edge.from)) || recreated.has(endNode(edge.to))

  applied.edges.forEach((current, key) => {
    const next = desired.edges.get(key)
    if (!next || touchesRecreated(next)) removeEdges.push(key)
  })

  desired.edges.forEach((next, key) => {
    const current = applied.edges.get(key)
    if (!current || touchesRecreated(next)) addEdges.push(key)
    else if (current.gain !== next.gain) updateEdges.push(key)
  })

  return {
    addInstances,
    updateInstances,
    removeInstances,
    addEdges,
    updateEdges,
    removeEdges
  }
}
