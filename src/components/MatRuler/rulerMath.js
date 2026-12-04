// Геометрия разметки левой панели (задача 5.2). Чистая функция — её
// проверяют тесты.
//
// Засечки стоят на тех же горизонталях, что линии сетки поля эффектов:
// поле начинается ниже панели (над ним голоса), поэтому сетка панели
// продолжает сетку поля вверх с тем же шагом. Снизу вверх: на нижней
// линии поля — длинная засечка с «1», на следующей — короткая, дальше
// снова длинная с «2» и так далее.
//
// Крупная сетка панели: горизонтали на линиях с цифрами и вертикали с
// тем же шагом (две клетки) — того же цвета, что сетка поля.

export const TICK = { short: 12, long: 30 }
const LABEL_GAP = 4

// width, height — размер панели; grid — где сетка поля в координатах
// панели: top и left — верхний и левый край первой линии, rows —
// сколько клеток до нижней линии, cell и line — размер клетки и
// толщина линии
export function rulerMarks(width, height, grid) {
  const ticks = []
  const numbers = []
  const rowsY = []
  if (width <= 0 || height <= 0 || !grid) {
    return { ticks, numbers, diagonals: [], lines: { rows: [], columns: [] } }
  }

  const { top, rows, cell, line, left = 0 } = grid
  // Середина линии: при толщине 2 px — целое число, линия чёткая
  const center = (k) => top + k * cell + line / 2
  const bottomY = center(rows)

  // k — номер линии сетки поля (0 — верхняя линия поля, отрицательные —
  // выше поля, над ним); j — номер снизу (0 — нижняя линия поля)
  const first = Math.ceil((0 - top - line / 2) / cell)
  for (let k = first; k <= rows; k++) {
    const y = center(k)
    if (y < line) continue
    const j = rows - k
    const size = j % 2 === 0 ? 'long' : 'short'
    // Нижняя линия поля совпадает с рамкой панели — засечку там рисует
    // сама рамка, а цифра «1» над ней нужна всё равно
    if (y <= height - line / 2) {
      const length = TICK[size]
      ticks.push({ x1: 0, x2: length, y, size })
      ticks.push({ x1: width - length, x2: width, y, size })
    }
    // Крупная сетка — на линиях с цифрами; нижняя совпадает с рамкой
    if (size === 'long' && y <= height - line) rowsY.push(y)
    if (size === 'long' && y - 7 <= height) {
      numbers.push({ value: j / 2 + 1, x: width - LABEL_GAP, y: y - 7 })
    }
  }

  // Диагонали 45° и 60°: из нижнего правого угла линейки вверх-влево;
  // у левого края (или у верха панели) обрываются
  const originX = width - TICK.long
  const originY = bottomY
  const diagonals = [45, 60].map((angle) => {
    const rad = (angle * Math.PI) / 180
    const tan = Math.tan(rad)
    let x2 = 0
    let y2 = originY - originX * tan
    if (y2 < 0) {
      y2 = 0
      x2 = originX - originY / tan
    }
    // Подпись «45°» / «60°» — вдоль линии недалеко от угла; на свёрнутой
    // панели подписи не помещаются
    const along = angle === 45 ? 120 : 84
    const label =
      width >= 160
        ? {
            x: originX - along * Math.cos(rad) - 8,
            y: originY - along * Math.sin(rad)
          }
        : null
    return { angle, x1: originX, y1: originY, x2, y2, label }
  })

  // Вертикали крупной сетки — продолжение линий поля влево через
  // одну, с тем же шагом, что и горизонтали (две клетки). left —
  // левый край первой линии поля в координатах панели. Линии у самой
  // рамки не рисуем — их заменяет рамка
  const step = cell * 2
  const columns = []
  const start = left + line / 2
  for (
    let x = start - Math.ceil((start - line) / step) * step;
    x <= width - line;
    x += step
  ) {
    if (x >= line) columns.push(x)
  }

  return { ticks, numbers, diagonals, lines: { rows: rowsY, columns } }
}
