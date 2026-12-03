import React, { useRef, useState } from 'react'

import {
  MAX_NODES,
  canAddNodes,
  nextColumnIndex,
  nodeCount
} from '../../core/state.js'
import AddFx from '../AddFx/AddFx.jsx'
import AddFxPopover from '../AddFxPopover/AddFxPopover.jsx'
import Button from '../Button/Button.jsx'
import Fx from '../Fx/Fx.jsx'
import Tempo from '../Tempo/Tempo.jsx'
import useNodeDrag from './useNodeDrag.js'

// Поле нод: колонки из состояния ядра (4 при раскрытой панели, 5 при
// свёрнутой). Карточка Add Effect — в конце колонки, куда ляжет
// следующая нода, клик по ней открывает выбор эффектов.
// Ноды можно переставлять, потянув за бейдж (useNodeDrag).
// Edit (или F) — режим редактирования: у нод кнопки выбора, внизу
// Reset All (убрать все эффекты) и Delete (удалить выбранные).
// Surprise Me (или R) — новые ручки, связи и голоса; ручки доезжают до
// новых значений плавно (задачи 4.1–4.2, App/useSurprise.js).
// Слева внизу — контрол темпа (Tempo)
export default function NodeSpace({
  state,
  drag,
  startChain,
  beats,
  dispatch,
  handleChange,
  handleSurprise
}) {
  const focusVoice = state.ui.openVoice
  const addCard = useRef(null)
  const [adding, setAdding] = useState(false)
  const canAdd = canAddNodes(state)
  const { columns } = state.layout
  const addColumn = nextColumnIndex(state)
  const columnsRef = useRef(null)
  const { dragging, startNodeDrag } = useNodeDrag(state, dispatch, columnsRef)
  const { editing, selected } = state.ui

  return (
    <section className="NodeSpace" aria-label="Effects">
      <div className="NodeSpace-columns" ref={columnsRef}>
        {columns.map((column, i) => (
          <div className="NodeSpace-column" key={i}>
            {column.map((nodeId) => (
              <Fx
                key={nodeId}
                state={state}
                nodeId={nodeId}
                linkTarget={
                  drag?.target === nodeId
                    ? (drag.voice ?? drag.color ?? 'chain')
                    : null
                }
                linkChain={Boolean(drag?.node)}
                linkRefused={
                  Boolean(drag?.node) && drag.target === nodeId && !drag.allowed
                }
                focusVoice={focusVoice}
                dragging={dragging === nodeId}
                editing={editing}
                selected={selected.includes(nodeId)}
                handleSelect={(id) =>
                  dispatch({ type: 'TOGGLE_SELECTED', nodeId: id })
                }
                handleDragStart={startNodeDrag}
                handleUnlink={(voice, id) =>
                  dispatch({ type: 'UNLINK', voice, nodeId: id })
                }
                handleUnchain={(from, to) =>
                  dispatch({ type: 'UNCHAIN', from, to })
                }
                handleChainStart={startChain}
                handleChange={handleChange}
              />
            ))}
            {i === addColumn && (
              <AddFx
                ref={addCard}
                disabled={!canAdd}
                open={adding}
                handleClick={() => setAdding((open) => !open)}
              />
            )}
          </div>
        ))}
      </div>

      {adding && canAdd && (
        <AddFxPopover
          anchor={addCard.current}
          room={MAX_NODES - nodeCount(state)}
          handleAdd={(types) => {
            dispatch({ type: 'ADD_NODES', types })
            setAdding(false)
          }}
          handleClose={() => setAdding(false)}
        />
      )}

      <div className="NodeSpace-tempo">
        <Tempo
          tempo={state.tempo}
          beats={beats}
          handleChange={handleChange}
          handleNudge={(by) => dispatch({ type: 'NUDGE_TEMPO', by })}
        />
      </div>

      {/* Кнопки по клеткам (задача 5.3): Edit и Surprise Me в нижнем ряду;
          в режиме Edit над ними второй ряд — Reset All и Delete, чтобы
          ряд не наезжал на темп даже на узком окне */}
      <div className="NodeSpace-buttons">
        {editing && (
          <div className="NodeSpace-row">
            <Button
              text="Reset All"
              cells={4}
              handleClick={() => dispatch({ type: 'RESET_NODES' })}
            />
            <Button
              text={selected.length ? `Delete ${selected.length}` : 'Delete'}
              cells={selected.length ? 4 : 3}
              faint={selected.length === 0}
              handleClick={() => dispatch({ type: 'DELETE_SELECTED' })}
            />
          </div>
        )}
        <div className="NodeSpace-row">
          <Button
            text="Edit"
            hotkey="F"
            cells={3}
            active={editing}
            handleClick={() => dispatch({ type: 'SET_EDITING', on: !editing })}
          />
          <Button
            icon="present"
            text="Surprise Me!"
            cells={6}
            handleClick={handleSurprise}
          />
        </div>
      </div>
    </section>
  )
}
