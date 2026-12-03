import React, { useEffect, useRef, useState } from 'react'

import { rulerMarks } from './rulerMath.js'

// Разметка левой панели — угол коврика (задача 5.2): по обоим краям
// засечки линейки на тех же горизонталях, что линии сетки поля эффектов
// (длинная с цифрой — на каждой второй, короткая — между ними), отсчёт
// снизу вверх, как на эскизе. Из нижнего правого угла — диагонали 45° и
// 60°, как на настоящем коврике.
//
// Рисуется в SVG по размеру панели. Где лежит сетка поля, читается из
// DOM: панель сворачивается, окно меняет размер, поэтому оба блока
// отслеживаются через ResizeObserver. Лежит под снегопадом и не
// перехватывает указатель

export default function MatRuler({ cell, line }) {
  const box = useRef(null)
  const [geometry, setGeometry] = useState(null)

  useEffect(() => {
    const el = box.current
    const space = document.querySelector('.NodeSpace')
    if (!el || !space) return

    function measure() {
      const panel = el.getBoundingClientRect()
      const field = space.getBoundingClientRect()
      setGeometry({
        width: Math.round(panel.width),
        height: Math.round(panel.height),
        grid: {
          top: Math.round(field.top - panel.top),
          rows: Math.round((field.height - line) / cell),
          cell,
          line
        }
      })
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(space)
    return () => observer.disconnect()
  }, [cell, line])

  const width = geometry?.width ?? 0
  const height = geometry?.height ?? 0
  const { ticks, numbers, diagonals } = rulerMarks(
    width,
    height,
    geometry?.grid
  )

  return (
    <div className="MatRuler" ref={box} aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {diagonals.map((d) => (
            <g key={d.angle} className="MatRuler-diagonal">
              <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} />
              {d.label && (
                <text
                  className="MatRuler-angle text-small"
                  x={d.label.x}
                  y={d.label.y}
                  textAnchor="end"
                >
                  {d.angle}°
                </text>
              )}
            </g>
          ))}
          {ticks.map((t, i) => (
            <line
              key={i}
              className={`MatRuler-tick is-${t.size}`}
              x1={t.x1}
              y1={t.y}
              x2={t.x2}
              y2={t.y}
            />
          ))}
          {numbers.map((n) => (
            <text
              key={n.value}
              className="MatRuler-number text-small"
              x={n.x}
              y={n.y}
              textAnchor="end"
            >
              {n.value}
            </text>
          ))}
        </svg>
      )}
    </div>
  )
}
