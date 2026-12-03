// Шредер (задача 5.7): удалённая карточка уходит в щель и режется на
// полоски. Звук отключается сразу — действие удаления уходит в ядро без
// ожидания; анимацию играет снимок карточки (Shredder.jsx).
//
// shred(ids, columns) снимает карточки со страницы до того, как React их
// уберёт, и отдаёт снимки слою Shredder. Порядок и задержки считают
// чистые функции ниже — их проверяют тесты.

// Пауза между карточками, когда их несколько (Reset All, Delete N)
export const STAGGER_MS = 110
// Сколько идёт анимация одной карточки
export const SHRED_MS = 1100

// Порядок «по очереди»: по рядам сверху вниз, в ряду — слева направо,
// как читают поле. Возвращает [{ id, delay }]
export function shredQueue(columns, ids) {
  const wanted = new Set(ids)
  const places = []
  columns.forEach((column, x) => {
    column.forEach((id, y) => {
      if (wanted.has(id)) places.push({ id, x, y })
    })
  })
  places.sort((a, b) => a.y - b.y || a.x - b.x)
  return places.map(({ id }, i) => ({ id, delay: i * STAGGER_MS }))
}

// Полоски: ширина около 22 px, не меньше 6 полосок. Каждая чуть
// отклоняется и поворачивается — своё у каждой, но без случайности,
// чтобы анимация не дёргалась при перерисовке
export function stripPlan(width) {
  const count = Math.max(6, Math.round(width / 22))
  const step = width / count
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1
    const wobble = ((i * 7) % 5) / 4 // 0…1
    return {
      left: i * step,
      width: step,
      drift: side * (3 + wobble * 6),
      turn: side * (2 + wobble * 7)
    }
  })
}

// ---------- Снимки и подписчики ----------

const listeners = new Set()
let pieces = []
let counter = 0

export function onShred(listener) {
  listeners.add(listener)
  listener(pieces)
  return () => listeners.delete(listener)
}

function emit() {
  listeners.forEach((listener) => listener(pieces))
}

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

// Копия карточки для анимации: без data-атрибутов (иначе слой связей
// нашёл бы в копиях лампочки и выходы), без кнопки и состояний выбора
function snapshot(element) {
  const copy = element.cloneNode(true)
  ;[copy, ...copy.querySelectorAll('*')].forEach((node) => {
    ;[...node.attributes].forEach(({ name }) => {
      if (name.startsWith('data-') || name === 'id') node.removeAttribute(name)
    })
  })
  copy.classList.remove('is-selected', 'is-dragging', 'is-editing')
  copy.querySelectorAll('.Fx-select').forEach((node) => node.remove())
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('inert', '')
  return copy
}

export function shred(ids, columns) {
  if (reducedMotion()) return

  const added = shredQueue(columns, ids)
    .map(({ id, delay }) => {
      const element = document.querySelector(`[data-node-id="${id}"]`)
      if (!element) return null
      const r = element.getBoundingClientRect()
      counter += 1
      return {
        key: `${id}-${counter}`,
        rect: { left: r.left, top: r.top, width: r.width, height: r.height },
        card: snapshot(element),
        delay
      }
    })
    .filter(Boolean)

  if (added.length === 0) return
  pieces = [...pieces, ...added]
  emit()

  added.forEach((piece) => {
    setTimeout(
      () => {
        pieces = pieces.filter((p) => p !== piece)
        emit()
      },
      piece.delay + SHRED_MS + 100
    )
  })
}
