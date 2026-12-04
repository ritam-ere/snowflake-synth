// Шредер (задача 5.7): удалённая карточка рвётся на 3–4 полоски, они
// разлетаются и исчезают. Звук отключается сразу — действие удаления
// уходит в ядро без ожидания; анимацию играет снимок карточки
// (Shredder.jsx).
//
// shred(ids, columns) снимает карточки со страницы до того, как React их
// уберёт, и отдаёт снимки слою Shredder. Порядок, задержки и форму
// полосок считают чистые функции ниже — их проверяют тесты.

// Пауза между карточками, когда их несколько (Reset All, Delete N)
export const STAGGER_MS = 110
// Сколько идёт анимация одной карточки
export const SHRED_MS = 650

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

// Запас за краями карточки: бейдж сверху, лампочки слева
const MARGIN = 20
// Шаг зубцов на линии разрыва
const TOOTH = 9

// Линия разрыва около x: зубчатая, сверху вниз. Зубцы не случайные,
// а зависят от номера линии — форма одна и та же при каждом кадре
function tearLine(x, height, cut) {
  const points = []
  const steps = Math.ceil((height + MARGIN * 2) / TOOTH)
  for (let j = 0; j <= steps; j++) {
    const y = Math.min(-MARGIN + j * TOOTH, height + MARGIN)
    const jag = ((j * 5 + cut * 3) % 7) - 3 // −3…3
    points.push([x + jag, y])
  }
  return points
}

// Полоски: 3 у узкой карточки, 4 у широкой. Для каждой — многоугольник
// для clip-path (в пикселях карточки) и куда она летит: крайние в
// стороны, средние почти вниз, каждая со своим поворотом
export function tearPlan(width, height) {
  const count = width < 180 ? 3 : 4
  const wobble = [-0.06, 0.05, -0.03]
  const cuts = Array.from({ length: count - 1 }, (_, i) =>
    tearLine(width * ((i + 1) / count + wobble[i]), height, i)
  )

  const outerLeft = [
    [-MARGIN, -MARGIN],
    [-MARGIN, height + MARGIN]
  ]
  const outerRight = [
    [width + MARGIN, -MARGIN],
    [width + MARGIN, height + MARGIN]
  ]

  return Array.from({ length: count }, (_, i) => {
    const left = i === 0 ? outerLeft : cuts[i - 1]
    const right = i === count - 1 ? outerRight : cuts[i]
    // По часовой: правый край сверху вниз, левый снизу вверх
    const outline = [...right, ...[...left].reverse()]
    const polygon = `polygon(${outline
      .map(([x, y]) => `${Math.round(x * 10) / 10}px ${y}px`)
      .join(', ')})`

    const from = i === 0 ? 0 : left[0][0]
    const to = i === count - 1 ? width : right[0][0]
    const center = (from + to) / 2
    // −1 у левого края, +1 у правого
    const side = (center - width / 2) / (width / 2)
    const sign = side < 0 ? -1 : 1

    return {
      polygon,
      origin: Math.round(center),
      drift: Math.round(side * 26),
      fall: 18 + (i % 2) * 14,
      turn: sign * (5 + ((i * 3) % 4) * 2)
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
