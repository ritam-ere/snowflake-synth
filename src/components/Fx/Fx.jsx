import React from 'react'

import { chainsTo, voicesThrough } from '../../core/chains.js'
import { EFFECTS } from '../../core/effects.js'
import { voicesOfNode } from '../../core/state.js'
import Dot from '../Dot/Dot.jsx'
import FxControls from './FxControls.jsx'

// Нода эффекта (Fx из кита): карточка высотой из кита, бейдж с названием
// сверху, «лампочки» слева и контролы по киту.
// Лампочки сверху вниз: голоса, подключённые напрямую (наведение → «×»),
// голоса, пришедшие по цепочке (полые, отключаются в начале цепочки),
// и белые входы цепочек (наведение → «×» разрывает цепочку).
// Справа внизу — выход: от него тянут цепочку к другой карточке (2.3).
// В режиме Edit контролы не крутятся, справа сверху — круглая кнопка
// выбора; клик по карточке тоже выбирает, наведённая карточка дрожит
export default function Fx({
  state,
  nodeId,
  linkTarget,
  linkRefused = false,
  focusVoice,
  dragging = false,
  editing = false,
  selected = false,
  handleSelect,
  handleDragStart,
  handleChange,
  handleUnlink,
  handleUnchain,
  handleChainStart
}) {
  const node = state.nodes[nodeId]
  const spec = EFFECTS[node.type]
  const voices = voicesOfNode(state, nodeId)
  const through = voicesThrough(state, nodeId)
  const via = through.filter((voice) => !voices.includes(voice))
  const inlets = chainsTo(state, nodeId)
  const labelOf = (id) => EFFECTS[state.nodes[id].type].label

  // Подсветка, когда над нодой отпускают протянутую связь
  const classes = ['Fx', `Fx-${node.type}`]
  // Режим связей: открыта плашка голоса — ноды, до которых он не доходит,
  // затемнены
  if (focusVoice && !through.includes(focusVoice)) classes.push('is-dimmed')
  if (dragging) classes.push('is-placeholder')
  if (editing) classes.push('is-editing')
  if (selected) classes.push('is-selected')
  if (linkTarget) {
    classes.push('is-link-target', `is-link-${linkTarget}`)
    if (voices.includes(linkTarget)) classes.push('is-linked-already')
    if (linkRefused) classes.push('is-link-refused')
  }

  return (
    <article
      className={classes.join(' ')}
      data-node-id={nodeId}
      style={{ height: spec.height }}
      aria-label={spec.label}
      onClick={(event) => {
        // бейдж — ручка перетаскивания, его клик не выбирает ноду
        if (
          editing &&
          !event.target.closest('.Fx-badge, .Fx-dots, .Fx-outlet')
        ) {
          handleSelect(nodeId)
        }
      }}
    >
      <span
        className="Fx-badge text-small"
        title="Drag to move"
        onPointerDown={(event) => handleDragStart?.(nodeId, event)}
      >
        {spec.label}
      </span>

      {through.length + inlets.length > 0 && (
        <span className="Fx-dots">
          {voices.map((voice) => (
            <span key={voice} className="Fx-lamp" data-lamp={voice}>
              <Dot voice={voice} />
              {/* Наведение на лампочку → «×»: клик отключает голос от ноды */}
              <span className="Fx-unlink">
                <Dot
                  voice={voice}
                  variant="delete"
                  label={`Unlink ${voice} from ${spec.label}`}
                  handleClick={() => handleUnlink(voice, nodeId)}
                />
              </span>
            </span>
          ))}
          {via.map((voice) => (
            <span
              key={voice}
              className="Fx-lamp is-via"
              data-lamp-via={voice}
              title={`${voice} comes through a chain`}
            >
              <Dot voice={voice} />
            </span>
          ))}
          {inlets.map((from) => (
            <span
              key={from}
              className="Fx-lamp is-inlet"
              data-inlet={`${from}>${nodeId}`}
            >
              <Dot voice="chain" />
              <span className="Fx-unlink">
                <Dot
                  voice="chain"
                  variant="delete"
                  label={`Unchain ${labelOf(from)} from ${spec.label}`}
                  handleClick={() => handleUnchain(from, nodeId)}
                />
              </span>
            </span>
          ))}
        </span>
      )}

      {!editing && (
        <span
          className="Fx-outlet"
          data-outlet={nodeId}
          title="Drag to another effect"
          onPointerDown={(event) => handleChainStart?.(nodeId, event)}
        >
          <Dot voice="chain" />
        </span>
      )}

      {editing && (
        <button
          type="button"
          className="Fx-select"
          aria-pressed={selected}
          aria-label={`Select ${spec.label}`}
          onClick={(event) => {
            event.stopPropagation()
            handleSelect(nodeId)
          }}
        >
          <span className="Fx-check" />
        </button>
      )}

      <FxControls node={node} inert={editing} handleChange={handleChange} />
    </article>
  )
}
