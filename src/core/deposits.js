// Конфетти на рабочих панелях (задача 6.2). Иногда кружок со стола
// оседает на случайную карточку эффекта или плашку голоса и лежит там
// под ручками. На одной панели — не больше MAX_PER_TARGET кружков.
//
// Чистые функции без DOM — их проверяют тесты; хранит и рисует
// components/Deposits.

// Какая доля нот роняет кружок на панель: за круг мелодии (~100 нот)
// оседает 6–7 кружков
export const DEPOSIT_CHANCE = 1 / 15
export const MAX_PER_TARGET = 6
// Радиусы — как у мелких и средних кружков на столе
const SIZES = [4, 5, 6, 7]
// Отступ от краёв панели: там скругления и лампочки
const EDGE = 14
// Сколько раз ищем место, где кружок не ляжет на соседа целиком
const TRIES = 12

// Куда упадёт кружок: из панелей, где ещё есть место. На плашку голоса
// не падает кружок того же голоса — он слился бы с заливкой.
// targets — [{ key, voice?, count }]; возвращает key или null
export function pickTarget(targets, voice, rand = Math.random) {
  const open = targets.filter(
    (t) => t.count < MAX_PER_TARGET && t.voice !== voice
  )
  if (open.length === 0) return null
  return open[Math.floor(rand() * open.length)].key
}

// Место на панели width × height: внутри, не у краёв и, если
// получится, не поверх других кружков. Возвращает { x, y, r } в px
export function pickSpot(width, height, existing = [], rand = Math.random) {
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
    // Насколько близко к ближайшему соседу (больше — лучше)
    const room = Math.min(
      Infinity,
      ...existing.map((p) => Math.hypot(p.x - spot.x, p.y - spot.y) - p.r - r)
    )
    if (room >= 0) return spot
    if (!best || room > best.room) best = { ...spot, room }
  }
  return { x: best.x, y: best.y, r: best.r }
}

// Кружок ссыпается с панели: куда он улетит от места, где лежал, px.
// Падает вниз с небольшим сносом, у каждого своё
export function spillPath(rand = Math.random) {
  return {
    dx: (rand() - 0.5) * 40,
    dy: 70 + rand() * 60
  }
}
