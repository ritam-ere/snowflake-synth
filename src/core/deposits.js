// Осевшее конфетти (задача 6.2). Иногда кружок со стола оседает на
// плашку голоса (поверх названия) или на поле эффектов (на коврик,
// мимо карточек и кнопок). У каждой поверхности свой предел.
//
// Чистые функции без DOM — их проверяют тесты; хранит и рисует
// components/Deposits.

// Какая доля нот роняет кружок: за круг мелодии (~100 нот) оседает
// 6–7 кружков
export const DEPOSIT_CHANCE = 1 / 15
// Предел по умолчанию — на плашке голоса; у поля свой (Deposits max)
export const MAX_PER_TARGET = 6
// Радиусы — как у мелких и средних кружков на столе
const SIZES = [4, 5, 6, 7]
// Отступ от краёв поверхности: там скругления
const EDGE = 14
// Зазор между кружком и карточкой или кнопкой, мимо которых он ложится
const CLEAR = 6
// Сколько раз ищем свободное место
const TRIES = 40

// Куда упадёт кружок: из поверхностей, где ещё есть место. На плашку
// голоса не падает кружок того же голоса — он слился бы с заливкой.
// targets — [{ key, voice?, count, max? }]; возвращает key или null
export function pickTarget(targets, voice, rand = Math.random) {
  const open = targets.filter(
    (t) => t.count < (t.max ?? MAX_PER_TARGET) && t.voice !== voice
  )
  if (open.length === 0) return null
  return open[Math.floor(rand() * open.length)].key
}

// Кружок задевает прямоугольник { left, top, right, bottom } с зазором
function hits(spot, rect) {
  const nx = Math.max(rect.left, Math.min(spot.x, rect.right))
  const ny = Math.max(rect.top, Math.min(spot.y, rect.bottom))
  return Math.hypot(spot.x - nx, spot.y - ny) < spot.r + CLEAR
}

// Место на поверхности width × height: внутри, не у краёв, мимо
// blocked (прямоугольники карточек и кнопок) и, если получится, не
// поверх других кружков. Возвращает { x, y, r } в px или null, если
// свободного места нет
export function pickSpot(
  width,
  height,
  existing = [],
  rand = Math.random,
  blocked = []
) {
  const r = SIZES[Math.floor(rand() * SIZES.length)]
  const spanX = Math.max(0, width - (EDGE + r) * 2)
  const spanY = Math.max(0, height - (EDGE + r) * 2)
  let best = null
  for (let i = 0; i < TRIES; i++) {
    const spot = {
      x: EDGE + r + rand() * spanX,
      y: EDGE + r + rand() * spanY,
      r
    }
    if (blocked.some((rect) => hits(spot, rect))) continue
    // Насколько близко к ближайшему соседу (больше — лучше)
    const room = Math.min(
      Infinity,
      ...existing.map((p) => Math.hypot(p.x - spot.x, p.y - spot.y) - p.r - r)
    )
    if (room >= 0) return spot
    if (!best || room > best.room) best = { ...spot, room }
  }
  return best && { x: best.x, y: best.y, r: best.r }
}
