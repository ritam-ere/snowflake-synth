import React, { useEffect, useRef, useState } from 'react'

import { rulerMarks } from './rulerMath.js'

// Разметка левой панели — угол коврика для резки (задача 5.2): по обоим
// краям засечки линейки (каждая клетка 28 px — короткая, каждые две —
// средняя, каждые четыре — длинная с цифрой), отсчёт снизу вверх, как на
// эскизе. Из нижнего правого угла — диагонали 45° и 60°, как на
// настоящем коврике.
//
// Рисуется в SVG по размеру панели: панель сворачивается и растягивается,
// поэтому размер читается через ResizeObserver. Лежит под снегопадом и
// не перехватывает указатель

export default function MatRuler() {
  const box = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.round(width), height: Math.round(height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const { width, height } = size
  const { ticks, numbers, diagonals } = rulerMarks(width, height)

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
