// Геометрия разметки левой панели (задача 5.2). Чистая функция — её
// проверяют тесты. Координаты — в пикселях панели, с полупикселем там,
// где линия толщиной 1 px должна лечь ровно на пиксель (иначе размоется).

export const CELL = 28
export const TICK = { short: 8, mid: 14, long: 26 }
const MARGIN = 14 // от нижнего края до первой засечки
const LABEL_GAP = 4

// Засечки по левому и правому краю снизу вверх, цифры у длинных
// засечек справа (1 — нижняя), диагонали 45° и 60° из нижнего правого
// угла к левому краю
export function rulerMarks(width, height) {
  const ticks = []
  const numbers = []
  if (width <= 0 || height <= 0) return { ticks, numbers, diagonals: [] }

  const count = Math.floor((height - MARGIN) / CELL)
  for (let i = 0; i <= count; i++) {
    const y = Math.round(height - MARGIN - i * CELL) + 0.5
    const size = i % 4 === 0 ? 'long' : i % 2 === 0 ? 'mid' : 'short'
    const length = TICK[size]
    ticks.push({ x1: 0, x2: length, y, size })
    ticks.push({ x1: width - length, x2: width, y, size })
    if (size === 'long') {
      numbers.push({
        value: i / 4 + 1,
        x: width - LABEL_GAP,
        // над засечкой: у нижней «1» под засечкой места нет
        y: y - 6
      })
    }
  }

  // Диагонали: из нижнего правого угла линейки вверх-влево; у левого
  // края (или у верха панели, если она узкая и высокая) обрываются
  const originX = width - TICK.long
  const originY = height - MARGIN
  const diagonals = [45, 60].map((angle) => {
    const tan = Math.tan((angle * Math.PI) / 180)
    let x2 = 0
    let y2 = originY - originX * tan
    if (y2 < 0) {
      y2 = 0
      x2 = originX - originY / tan
    }
    // Подпись «45°» / «60°» — вдоль линии, недалеко от угла; на
    // свёрнутой панели подписи не помещаются
    const along = angle === 45 ? 120 : 84
    const label =
      width >= 160
        ? {
            x: originX - along * Math.cos((angle * Math.PI) / 180) - 8,
            y: originY - along * Math.sin((angle * Math.PI) / 180)
          }
        : null
    return { angle, x1: originX, y1: originY, x2, y2, label }
  })

  return { ticks, numbers, diagonals }
}
