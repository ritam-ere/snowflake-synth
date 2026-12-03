// Поле эффектов — целое число клеток коврика (задача 5.2). Чистые функции,
// их проверяют тесты.
//
// Поле занимает всё, что осталось справа от панели и под голосами, но
// его ширина и высота подгоняются под целое число клеток плюс толщина
// линии: первая линия сетки лежит на левом/верхнем крае поля, последняя —
// ровно на правом/нижнем. Остаток (меньше клетки) уходит во внешний
// отступ экрана справа и снизу — так низ левой панели совпадает с низом
// поля, а правый край плашек голосов — с правым краем поля.

// Размер клетки и толщина линий сетки, в пикселях. Клетку 36 выбрала
// пользователь 4 декабря 2026 из вариантов 28, 36 и 56
export const CELL = 36
export const LINE = 2

// Константы раскладки — как в stylesheets/vars.css
export const LAYOUT = {
  pad: 12, // --screen-padding
  gapMain: 16, // --gap-main: панель ↔ музыка
  gapMusic: 8, // --gap-music: голоса ↔ поле
  voiceHeight: 160, // --voice-height
  panelOpen: 324,
  panelClosed: 80,
  minWidth: 1024, // .App min-width
  minHeight: 640 // .App min-height
}

// Сколько клеток помещается и сколько пикселей лишних
export function snap(size, cell = CELL, line = LINE) {
  const cells = Math.max(1, Math.floor((size - line) / cell))
  return { cells, used: cells * cell + line, extra: size - cells * cell - line }
}

// Раскладка экрана: сколько клеток у поля и какой добавочный отступ
// справа и снизу. panelOpen — раскрыта ли левая панель (целевая ширина,
// а не текущая во время анимации сворачивания)
export function matLayout(
  width,
  height,
  panelOpen,
  cell = CELL,
  line = LINE,
  layout = LAYOUT
) {
  const w = Math.max(width, layout.minWidth)
  const h = Math.max(height, layout.minHeight)
  const panel = panelOpen ? layout.panelOpen : layout.panelClosed

  const fieldW = w - 2 * layout.pad - panel - layout.gapMain
  const fieldH = h - 2 * layout.pad - layout.voiceHeight - layout.gapMusic

  const x = snap(fieldW, cell, line)
  const y = snap(fieldH, cell, line)

  return {
    cols: x.cells,
    rows: y.cells,
    width: x.used,
    height: y.used,
    snapX: x.extra,
    snapY: y.extra
  }
}

// Колонок карточек на поле (задача 5.3): колонка — 5 клеток, между
// колонками и у левого края — по клетке, справа хватает остатка.
// От одной до шести
export const CARD_CELLS = 5
export function columnsFor(cols) {
  return Math.min(6, Math.max(1, Math.floor(cols / (CARD_CELLS + 1))))
}
