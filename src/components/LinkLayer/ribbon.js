// Геометрия и пружина протяжек-серпантина (задача 5.6). Чистые функции —
// их проверяют тесты.
//
// Протяжка — S-кривая: из точки голоса (или выхода
// карточки) уходит вниз, к цели подходит сверху. Сверху добавлено
// провисание: чем дальше концы по горизонтали, тем ниже «живот» ленты.

// Провисание: доля горизонтального расстояния и предел в пикселях
const SAG_SHARE = 0.12
const SAG_MAX = 48

// Опорные точки кривой: { c1, c2 }
export function ribbonControls(from, to) {
  const dy = Math.max(40, Math.abs(to.y - from.y) / 2)
  // Провисание не больше 0.8 dy: иначе лента подходила бы к цели снизу
  const sag = Math.min(SAG_MAX, Math.abs(to.x - from.x) * SAG_SHARE, dy * 0.8)
  return {
    c1: { x: from.x, y: from.y + dy + sag },
    c2: { x: to.x, y: to.y - dy + sag }
  }
}

const f = (n) => Math.round(n * 10) / 10

// Путь SVG по концам и опорным точкам — середина ленты
export function curvePath(from, c1, c2, to) {
  return (
    `M ${f(from.x)} ${f(from.y)} ` +
    `C ${f(c1.x)} ${f(c1.y)}, ${f(c2.x)} ${f(c2.y)}, ${f(to.x)} ${f(to.y)}`
  )
}

// Точка кривой Безье и её касательная при t от 0 до 1
function bezier(p0, p1, p2, p3, t) {
  const u = 1 - t
  const point = (a, b, c, d) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
  const tangent = (a, b, c, d) =>
    3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c)
  return {
    x: point(p0.x, p1.x, p2.x, p3.x),
    y: point(p0.y, p1.y, p2.y, p3.y),
    dx: tangent(p0.x, p1.x, p2.x, p3.x),
    dy: tangent(p0.y, p1.y, p2.y, p3.y)
  }
}

// «Прядь» ленты: та же кривая, сдвинутая на shift пикселей поперёк —
// по нормали в каждой точке. Из четырёх прядей с пунктиром собраны косые
// полоски. Ломаная из отрезков примерно по 8 px — на глаз гладкая
export function strandPath(from, c1, c2, to, shift) {
  const chord =
    Math.hypot(c1.x - from.x, c1.y - from.y) +
    Math.hypot(c2.x - c1.x, c2.y - c1.y) +
    Math.hypot(to.x - c2.x, to.y - c2.y)
  const steps = Math.max(8, Math.min(64, Math.round(chord / 8)))

  const points = []
  for (let i = 0; i <= steps; i++) {
    const p = bezier(from, c1, c2, to, i / steps)
    const length = Math.hypot(p.dx, p.dy) || 1
    // Нормаль — касательная, повёрнутая на 90°
    points.push(
      `${f(p.x - (p.dy / length) * shift)} ${f(p.y + (p.dx / length) * shift)}`
    )
  }
  return `M ${points.join(' L ')}`
}

// Пружина: опорные точки ленты догоняют свои места с перелётом, поэтому
// лента пружинит, когда тянешь карточку
export const SPRING = { stiffness: 90, damping: 8 }

// Один шаг пружины для одного числа. dt в секундах; длинный кадр
// (вкладка была в фоне) обрезаем, чтобы лента не улетела
export function stepSpring(position, velocity, target, dt) {
  const step = Math.min(dt, 1 / 30)
  const force =
    SPRING.stiffness * (target - position) - SPRING.damping * velocity
  const nextVelocity = velocity + force * step
  return {
    position: position + nextVelocity * step,
    velocity: nextVelocity
  }
}

// Пружина успокоилась: ближе 0.1 px к цели и почти не движется
export function isSettled(position, velocity, target) {
  return Math.abs(target - position) < 0.1 && Math.abs(velocity) < 0.5
}
