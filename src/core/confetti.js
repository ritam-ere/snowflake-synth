// Конфетти на столе (задача 6.1): вид сверху. Каждая нота — вспышка из
// 3–6 плоских кружков в случайной точке стола. Кружки разлетаются,
// скользят, тормозят трением и останавливаются. Курсор их расталкивает.
// В начале каждого круга мелодии стол сдувает. Ножницы сэмплера
// разрезают лежащие кружки пополам (задача 6.3).
//
// Чистые функции без DOM — их проверяют тесты; рисует
// components/Confetti.

// Сколько бумажек на столе одновременно. Лишние — самые старые —
// тают, чтобы страница не тормозила
export const MAX_PIECES = 110
// Трение: скорость падает в e раз за 1 / FRICTION секунды
export const FRICTION = 3.2
// Остановилась — быстрее этого уже не считаем движением, px/с
export const REST_SPEED = 4
// Отступ точки вспышки от краёв стола
export const MARGIN = 28
// Радиусы кружков, px: мелких больше, крупных меньше
const SIZES = [4, 5, 6, 7, 9, 11]
// Курсор: радиус влияния и сила толчка
export const CURSOR_RADIUS = 44
const CURSOR_FORCE = 1400
// Порыв, сдувающий стол
const GUST_SPEED = 900
const GUST_FRICTION = 0.4

// Сколько бумажек даёт нота: 3 у тихой, 6 у громкой
export function burstSize(velocity) {
  const v = Math.min(1, Math.max(0, velocity ?? 0.7))
  return 3 + Math.round(v * 3)
}

// Точка вспышки — где угодно на столе, кроме краёв
export function burstPoint(width, height, rand = Math.random) {
  return {
    x: MARGIN + rand() * Math.max(0, width - MARGIN * 2),
    y: MARGIN + rand() * Math.max(0, height - MARGIN * 2)
  }
}

// Вспышка: count кружков из точки (x, y) во все стороны. shades —
// сколько оттенков у голоса, у каждого кружка свой
export function burst(x, y, count, shades = 1, rand = Math.random) {
  const turn = rand() * Math.PI * 2
  return Array.from({ length: count }, (_, i) => {
    // Равномерно по кругу с небольшим разбросом — не слипаются
    const angle = turn + ((i + rand() * 0.6) / count) * Math.PI * 2
    const speed = 140 + rand() * 220
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: SIZES[Math.floor(rand() * SIZES.length)],
      shade: Math.floor(rand() * shades),
      alpha: 1,
      fading: false,
      gust: null
    }
  })
}

// Где остановится кружок, если его не трогать: путь при трении —
// скорость / FRICTION. Нужно для спокойного режима (без движения)
export function restPoint(piece) {
  return {
    x: piece.x + piece.vx / FRICTION,
    y: piece.y + piece.vy / FRICTION
  }
}

// Шаг движения: трение и мягкие борта стола. Сдуваемые кружки
// (gust) летят почти без трения и через борта
export function step(piece, dt, width, height) {
  const friction = piece.gust ? GUST_FRICTION : FRICTION
  const keep = Math.exp(-friction * dt)
  piece.vx *= keep
  piece.vy *= keep
  piece.x += piece.vx * dt
  piece.y += piece.vy * dt
  // Половинка после разреза поворачивается и тоже тормозит
  if (piece.spin) {
    piece.spin *= keep
    piece.angle += piece.spin * dt
    if (Math.abs(piece.spin) < 0.05) piece.spin = 0
  }

  if (!piece.gust) {
    const r = piece.r
    if (piece.x < r) {
      piece.x = r
      piece.vx = Math.abs(piece.vx) * 0.4
    } else if (piece.x > width - r) {
      piece.x = width - r
      piece.vx = -Math.abs(piece.vx) * 0.4
    }
    if (piece.y < r) {
      piece.y = r
      piece.vy = Math.abs(piece.vy) * 0.4
    } else if (piece.y > height - r) {
      piece.y = height - r
      piece.vy = -Math.abs(piece.vy) * 0.4
    }
    if (Math.hypot(piece.vx, piece.vy) < REST_SPEED) {
      piece.vx = 0
      piece.vy = 0
    }
  }
  return piece
}

// Курсор толкает кружки от себя: чем ближе, тем сильнее
export function push(piece, cursor, dt) {
  const dx = piece.x - cursor.x
  const dy = piece.y - cursor.y
  const distance = Math.hypot(dx, dy)
  const reach = CURSOR_RADIUS + piece.r
  if (distance >= reach) return piece
  // Курсор ровно в центре — толкаем в любую сторону
  const nx = distance > 0.01 ? dx / distance : 1
  const ny = distance > 0.01 ? dy / distance : 0
  const force = CURSOR_FORCE * (1 - distance / reach)
  piece.vx += nx * force * dt
  piece.vy += ny * force * dt
  return piece
}

// Порыв: стол сдувает вверх, снизу вверх волной — нижние кружки
// срываются первыми. Возвращает задержку старта для кружка, с
// после начала порыва
export function gustDelay(piece, height) {
  return (1 - piece.y / Math.max(1, height)) * 0.35
}

export function blow(piece, rand = Math.random) {
  const speed = GUST_SPEED * (0.75 + rand() * 0.5)
  piece.gust = true
  piece.vx = (rand() - 0.5) * 260
  piece.vy = -speed
  return piece
}

// Улетел за край целиком
export function isGone(piece, width, height) {
  const r = piece.r
  return (
    piece.x < -r || piece.x > width + r || piece.y < -r || piece.y > height + r
  )
}

// Переполнение: сколько самых старых кружков пора растворить
export function overflow(count) {
  return Math.max(0, count - MAX_PIECES)
}

// Номер круга мелодии по позиции в долях. Сменился — пора сдувать
export function loopIndex(beats, loopBeats) {
  if (beats === null || !loopBeats) return null
  return Math.floor(beats / loopBeats + 1e-6)
}

// ---------- Ножницы (задача 6.3) ----------
// Удар ножниц проводит через стол прямой разрез. Он идёт от одного края
// к другому за CUT_SWEEP секунд; кружок, до которого дошёл разрез,
// распадается на две половинки, они разъезжаются от линии.

export const CUT_SWEEP = 0.22
// Скорость, с которой половинки разъезжаются, px/с
const CUT_SPEED = 70
// Поворот половинок, рад/с
const CUT_SPIN = 2.2

// Линия разреза: через случайную точку в середине стола, под случайным
// углом, длиной во всю диагональ — выходит за края с обеих сторон.
// Возвращает { x, y, angle, length }: (x, y) — середина
export function cutLine(width, height, rand = Math.random) {
  return {
    x: width * (0.25 + rand() * 0.5),
    y: height * (0.25 + rand() * 0.5),
    angle: rand() * Math.PI,
    length: Math.hypot(width, height) * 2
  }
}

// Концы линии разреза
export function cutEnds(line) {
  const dx = (Math.cos(line.angle) * line.length) / 2
  const dy = (Math.sin(line.angle) * line.length) / 2
  return {
    x1: line.x - dx,
    y1: line.y - dy,
    x2: line.x + dx,
    y2: line.y + dy
  }
}

// Задевает ли разрез кружок. Возвращает долю пути разреза (0 — начало,
// 1 — конец), на которой он дойдёт до кружка, или null. Половинки
// второй раз не режутся
export function cutAt(piece, line) {
  if (piece.half !== undefined || piece.gust) return null
  const cos = Math.cos(line.angle)
  const sin = Math.sin(line.angle)
  const dx = piece.x - line.x
  const dy = piece.y - line.y
  // Расстояние от центра кружка до линии
  if (Math.abs(-sin * dx + cos * dy) >= piece.r) return null
  return (dx * cos + dy * sin) / line.length + 0.5
}

// Две половинки разрезанного кружка: плоской стороной к линии, каждая
// со своей стороны. Полукруг — дуга от angle до angle + π
export function split(piece, line, rand = Math.random) {
  const nx = -Math.sin(line.angle)
  const ny = Math.cos(line.angle)
  return [1, -1].map((side) => {
    const speed = CUT_SPEED * (0.7 + rand() * 0.6)
    return {
      ...piece,
      half: true,
      // Полукруг со стороны +n — от угла линии, со стороны −n — от
      // противоположного
      angle: line.angle + (side === 1 ? 0 : Math.PI),
      spin: side * CUT_SPIN * (0.5 + rand()),
      x: piece.x + nx * side,
      y: piece.y + ny * side,
      vx: piece.vx + nx * side * speed,
      vy: piece.vy + ny * side * speed
    }
  })
}
