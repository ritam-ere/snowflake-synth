import { describe, expect, test } from 'bun:test'

import {
  canChain,
  chainError,
  chainsFrom,
  chainsTo,
  isChained,
  voicesThrough
} from './chains.js'
import { createInitialState, reducer } from './state.js'

// Стартовое состояние: n1 Vibrato, n2 Delay, n3 Reverb, n4 Reverb;
// lead → n1, n2; bass → n1, n3; extra → n1, n2, n4

function run(state, ...actions) {
  return actions.reduce((s, a) => reducer(s, a), state)
}

function deepFreeze(obj) {
  Object.values(obj).forEach((v) => {
    if (v && typeof v === 'object') deepFreeze(v)
  })
  return Object.freeze(obj)
}

function fresh() {
  return deepFreeze(createInitialState())
}

const chain = (from, to) => ({ type: 'CHAIN', from, to })

describe('Цепочки: добавление', () => {
  test('на старте цепочек нет', () => {
    expect(fresh().chains).toEqual([])
  })

  test('эффект → эффект', () => {
    const s = run(fresh(), chain('n1', 'n3'))
    expect(s.chains).toEqual([{ from: 'n1', to: 'n3' }])
    expect(isChained(s, 'n1', 'n3')).toBe(true)
    expect(isChained(s, 'n3', 'n1')).toBe(false)
  })

  test('цепочка из трёх эффектов', () => {
    const s = run(fresh(), chain('n1', 'n2'), chain('n2', 'n3'))
    expect(chainsFrom(s, 'n1')).toEqual(['n2'])
    expect(chainsFrom(s, 'n2')).toEqual(['n3'])
    expect(chainsTo(s, 'n3')).toEqual(['n2'])
  })

  test('ветвление и слияние разрешены', () => {
    const s = run(
      fresh(),
      chain('n1', 'n2'),
      chain('n1', 'n3'),
      chain('n2', 'n4'),
      chain('n3', 'n4')
    )
    expect(chainsFrom(s, 'n1')).toEqual(['n2', 'n3'])
    expect(chainsTo(s, 'n4')).toEqual(['n2', 'n3'])
  })
})

describe('Цепочки: запреты', () => {
  test('эффект сам с собой', () => {
    const s = fresh()
    expect(chainError(s, 'n1', 'n1')).toBe('self')
    expect(reducer(s, chain('n1', 'n1'))).toBe(s)
  })

  test('повтор той же связи', () => {
    const s = run(fresh(), chain('n1', 'n2'))
    expect(chainError(s, 'n1', 'n2')).toBe('duplicate')
    expect(reducer(s, chain('n1', 'n2'))).toBe(s)
  })

  test('круг из двух: n1 → n2, затем n2 → n1', () => {
    const s = run(fresh(), chain('n1', 'n2'))
    expect(chainError(s, 'n2', 'n1')).toBe('cycle')
    expect(reducer(s, chain('n2', 'n1'))).toBe(s)
  })

  test('длинный круг через три эффекта: n1 → n2 → n3, затем n3 → n1', () => {
    const s = run(fresh(), chain('n1', 'n2'), chain('n2', 'n3'))
    expect(chainError(s, 'n3', 'n1')).toBe('cycle')
    expect(reducer(s, chain('n3', 'n1'))).toBe(s)
  })

  test('круг через ветку тоже ловится', () => {
    const s = run(
      fresh(),
      chain('n1', 'n2'),
      chain('n1', 'n3'),
      chain('n3', 'n4')
    )
    expect(chainError(s, 'n4', 'n1')).toBe('cycle')
    // А связь между ветками кругом не является
    expect(canChain(s, 'n2', 'n4')).toBe(true)
  })

  test('несуществующий эффект', () => {
    const s = fresh()
    expect(chainError(s, 'n1', 'n99')).toBe('missing')
    expect(chainError(s, 'n99', 'n1')).toBe('missing')
    expect(reducer(s, chain('n99', 'n1'))).toBe(s)
    expect(reducer(s, { type: 'CHAIN' })).toBe(s)
  })
})

describe('Цепочки: разрыв и удаление', () => {
  test('UNCHAIN разрывает связь', () => {
    const s = run(fresh(), chain('n1', 'n2'), {
      type: 'UNCHAIN',
      from: 'n1',
      to: 'n2'
    })
    expect(s.chains).toEqual([])
  })

  test('разрыв несуществующей связи ничего не меняет', () => {
    const s = fresh()
    expect(reducer(s, { type: 'UNCHAIN', from: 'n1', to: 'n2' })).toBe(s)
  })

  test('после разрыва круг снова можно было бы замкнуть иначе', () => {
    const s = run(fresh(), chain('n1', 'n2'), {
      type: 'UNCHAIN',
      from: 'n1',
      to: 'n2'
    })
    expect(canChain(s, 'n2', 'n1')).toBe(true)
  })

  test('удаление эффекта убирает все его цепочки, соседи не соединяются', () => {
    const s = run(
      fresh(),
      chain('n1', 'n2'),
      chain('n2', 'n3'),
      chain('n1', 'n4'),
      { type: 'DELETE_NODES', nodeIds: ['n2'] }
    )
    expect(s.chains).toEqual([{ from: 'n1', to: 'n4' }])
  })

  test('Delete в режиме Edit и Reset All тоже убирают цепочки', () => {
    const chained = run(fresh(), chain('n1', 'n2'), chain('n3', 'n4'))
    const deleted = run(
      chained,
      { type: 'SET_EDITING', on: true },
      { type: 'TOGGLE_SELECTED', nodeId: 'n4' },
      { type: 'DELETE_SELECTED' }
    )
    expect(deleted.chains).toEqual([{ from: 'n1', to: 'n2' }])
    expect(run(chained, { type: 'RESET_NODES' }).chains).toEqual([])
  })

  test('новые ноды после удаления получают новые id, старые цепочки не оживают', () => {
    const s = run(
      fresh(),
      chain('n3', 'n4'),
      { type: 'DELETE_NODES', nodeIds: ['n4'] },
      { type: 'ADD_NODES', types: ['reverb'] }
    )
    expect(s.nodes.n4).toBeUndefined()
    expect(s.chains).toEqual([])
  })
})

describe('Какие голоса доходят до эффекта', () => {
  test('без цепочек — только подключённые напрямую', () => {
    const s = fresh()
    expect(voicesThrough(s, 'n3')).toEqual(['bass'])
    expect(voicesThrough(s, 'n2')).toEqual(['lead', 'extra'])
  })

  test('по цепочке голоса приходят дальше', () => {
    // bass → n3 → n4; extra и так в n4
    const s = run(fresh(), chain('n3', 'n4'))
    expect(voicesThrough(s, 'n4')).toEqual(['bass', 'extra'])
  })

  test('через несколько звеньев и в постоянном порядке', () => {
    // n2 (lead, extra) → n3 (bass) → новая n5 без своих голосов
    const s = run(
      fresh(),
      { type: 'ADD_NODES', types: ['chorus'] },
      chain('n2', 'n3'),
      chain('n3', 'n5')
    )
    expect(voicesThrough(s, 'n5')).toEqual(['lead', 'bass', 'extra'])
  })

  test('эффект без голосов и без входящих цепочек — пустой', () => {
    const s = run(fresh(), { type: 'ADD_NODES', types: ['chorus'] })
    expect(voicesThrough(s, 'n5')).toEqual([])
  })
})

describe('Цепочки не ломают общие правила', () => {
  test('старое состояние не меняется', () => {
    expect(() =>
      run(
        fresh(),
        chain('n1', 'n2'),
        chain('n2', 'n3'),
        { type: 'UNCHAIN', from: 'n1', to: 'n2' },
        { type: 'DELETE_NODES', nodeIds: ['n3'] }
      )
    ).not.toThrow()
  })

  test('связи голос → эффект работают как раньше', () => {
    const s = run(fresh(), chain('n1', 'n2'), {
      type: 'UNLINK',
      voice: 'lead',
      nodeId: 'n2'
    })
    expect(s.links.some((l) => l.voice === 'lead' && l.node === 'n2')).toBe(
      false
    )
    expect(s.chains).toEqual([{ from: 'n1', to: 'n2' }])
  })
})
