import { describe, expect, test } from 'bun:test'

import { createInitialState, reducer } from '../core/state.js'
import { EMPTY_GRAPH, desiredGraph, diffGraph } from './graph.js'

// Стартовое состояние: n1 Vibrato, n2 Delay, n3 Reverb, n4 Reverb;
// lead → n1, n2; bass → n1, n3; extra → n1, n2, n4

const sorted = (iterable) => [...iterable].sort()

function apply(state, ...actions) {
  return actions.reduce((s, action) => reducer(s, action), state)
}

function diffOf(before, after) {
  return diffGraph(desiredGraph(before), desiredGraph(after))
}

const gainOf = (graph, key) => graph.edges.get(key)?.gain

const NOTHING = {
  addInstances: [],
  updateInstances: [],
  removeInstances: [],
  addEdges: [],
  updateEdges: [],
  removeEdges: []
}

describe('желаемый граф', () => {
  test('стартовое состояние: 4 эффекта, каждый голос делится между своими', () => {
    const graph = desiredGraph(createInitialState())

    expect(sorted(graph.instances.keys())).toEqual(['n1', 'n2', 'n3', 'n4'])
    expect(graph.instances.get('n2').type).toBe('delay')

    // lead и bass — по половине в каждую из двух веток, extra — по трети
    expect(gainOf(graph, 'voice:lead>node:n1')).toBe(0.5)
    expect(gainOf(graph, 'voice:lead>node:n2')).toBe(0.5)
    expect(gainOf(graph, 'voice:bass>node:n3')).toBe(0.5)
    expect(gainOf(graph, 'voice:extra>node:n4')).toBeCloseTo(1 / 3)

    // Цепочек нет: каждый эффект звучит в выход целиком
    ;['n1', 'n2', 'n3', 'n4'].forEach((id) => {
      expect(gainOf(graph, `node:${id}>master`)).toBe(1)
    })

    // Голоса со связями напрямую в выход не идут
    expect(graph.edges.has('voice:lead>master')).toBe(false)
    expect(graph.edges.size).toBe(7 + 4)
  })

  test('голос без связей звучит прямо в выход', () => {
    const state = apply(
      createInitialState(),
      { type: 'UNLINK', voice: 'bass', nodeId: 'n1' },
      { type: 'UNLINK', voice: 'bass', nodeId: 'n3' }
    )
    const graph = desiredGraph(state)

    expect(gainOf(graph, 'voice:bass>master')).toBe(1)
    // Reverb n3 остался без голосов — его нет
    expect(graph.instances.has('n3')).toBe(false)
  })

  test('цепочка: звук эффекта идёт в следующий, а не в выход', () => {
    const state = apply(createInitialState(), {
      type: 'CHAIN',
      from: 'n1',
      to: 'n3'
    })
    const graph = desiredGraph(state)

    expect(gainOf(graph, 'node:n1>node:n3')).toBe(1)
    expect(graph.edges.has('node:n1>master')).toBe(false)
    expect(gainOf(graph, 'node:n3>master')).toBe(1)
  })

  test('эффект с двумя цепочками отдаёт в каждую половину', () => {
    const state = apply(
      createInitialState(),
      { type: 'CHAIN', from: 'n1', to: 'n3' },
      { type: 'CHAIN', from: 'n1', to: 'n4' }
    )
    const graph = desiredGraph(state)

    expect(gainOf(graph, 'node:n1>node:n3')).toBe(0.5)
    expect(gainOf(graph, 'node:n1>node:n4')).toBe(0.5)
  })

  test('эффект без голосов звучит, только когда до него дошла цепочка', () => {
    const alone = apply(createInitialState(), {
      type: 'ADD_NODES',
      types: ['chorus']
    })
    expect(desiredGraph(alone).instances.has('n5')).toBe(false)

    const chained = apply(alone, { type: 'CHAIN', from: 'n2', to: 'n5' })
    const graph = desiredGraph(chained)
    expect(graph.instances.has('n5')).toBe(true)
    expect(gainOf(graph, 'node:n2>node:n5')).toBe(1)
    expect(gainOf(graph, 'node:n5>master')).toBe(1)
  })

  test('цепочка из эффекта без голосов не звучит', () => {
    const state = apply(
      createInitialState(),
      { type: 'ADD_NODES', types: ['chorus', 'phaser'] },
      { type: 'CHAIN', from: 'n5', to: 'n6' }
    )
    const graph = desiredGraph(state)
    expect(graph.instances.has('n5')).toBe(false)
    expect(graph.instances.has('n6')).toBe(false)
    expect(graph.edges.has('node:n5>node:n6')).toBe(false)
  })

  test('Distortion — один экземпляр на все голоса', () => {
    const state = apply(
      createInitialState(),
      { type: 'ADD_NODES', types: ['distortion'] },
      { type: 'LINK', voice: 'lead', nodeId: 'n5' },
      { type: 'LINK', voice: 'bass', nodeId: 'n5' }
    )
    const graph = desiredGraph(state)

    expect(graph.instances.has('n5')).toBe(true)
    expect(graph.instances.has('n5:lead')).toBe(false)
  })

  test('связь с несуществующей нодой пропускается, голос звучит в выход', () => {
    const state = createInitialState()
    const broken = { ...state, links: [{ voice: 'lead', node: 'n99' }] }
    const graph = desiredGraph(broken)

    expect(graph.instances.size).toBe(0)
    expect(gainOf(graph, 'voice:lead>master')).toBe(1)
  })
})

describe('разница графов', () => {
  test('из пустого — всё создать', () => {
    const diff = diffGraph(EMPTY_GRAPH, desiredGraph(createInitialState()))

    expect(diff.addInstances.length).toBe(4)
    expect(diff.addEdges.length).toBe(11)
    expect(diff.removeInstances).toEqual([])
    expect(diff.removeEdges).toEqual([])
  })

  test('без изменений — ничего не делать', () => {
    const state = createInitialState()
    expect(diffOf(state, state)).toEqual(NOTHING)
  })

  test('голос подключили к ещё одной ноде — новая связь и новые доли', () => {
    const before = createInitialState()
    const after = apply(before, { type: 'LINK', voice: 'lead', nodeId: 'n3' })

    expect(diffOf(before, after)).toEqual({
      ...NOTHING,
      addEdges: ['voice:lead>node:n3'],
      updateEdges: ['voice:lead>node:n1', 'voice:lead>node:n2']
    })
  })

  test('отключили последний голос — эффект и его связи удаляются', () => {
    const before = createInitialState()
    const after = apply(before, { type: 'UNLINK', voice: 'bass', nodeId: 'n3' })

    expect(diffOf(before, after)).toEqual({
      ...NOTHING,
      removeInstances: ['n3'],
      removeEdges: ['voice:bass>node:n3', 'node:n3>master'],
      updateEdges: ['voice:bass>node:n1']
    })
  })

  test('параметр ноды — обновить её эффект, связи не трогать', () => {
    const before = createInitialState()
    const after = apply(before, {
      type: 'CHANGE',
      property: ['nodes', 'n1', 'settings', 'depth'],
      value: 0.8
    })

    expect(diffOf(before, after)).toEqual({
      ...NOTHING,
      updateInstances: ['n1']
    })
  })

  test('цепочка — выход эффекта переезжает со входа мастера в следующий', () => {
    const before = createInitialState()
    const after = apply(before, { type: 'CHAIN', from: 'n1', to: 'n3' })

    expect(diffOf(before, after)).toEqual({
      ...NOTHING,
      addEdges: ['node:n1>node:n3'],
      removeEdges: ['node:n1>master']
    })
  })

  test('перестановка нод и смена темпа звук графа не меняют', () => {
    const before = createInitialState()
    const after = apply(
      before,
      { type: 'MOVE_NODE', nodeId: 'n4', toColumn: 0, toIndex: 0 },
      { type: 'SET_TEMPO', bpm: 120 }
    )

    expect(diffOf(before, after)).toEqual(NOTHING)
  })

  test('максимум: 12 нод × 3 голоса — 12 эффектов, 36 + 12 связей', () => {
    let state = apply(createInitialState(), {
      type: 'ADD_NODES',
      types: [
        'chorus',
        'distortion',
        'phaser',
        'pitchShift',
        'delay',
        'vibrato',
        'reverb',
        'chorus'
      ]
    })
    Object.keys(state.nodes).forEach((nodeId) => {
      ;['lead', 'bass', 'extra'].forEach((voice) => {
        state = reducer(state, { type: 'LINK', voice, nodeId })
      })
    })
    const { instances, edges } = desiredGraph(state)

    expect(instances.size).toBe(12)
    expect(edges.size).toBe(36 + 12)
    expect(edges.get('voice:lead>node:n7').gain).toBeCloseTo(1 / 12)
  })
})
