// «Вырезанная» карточка (задача 5.4): у каждого угла свой радиус, будто
// карточку вырезали ножницами. В макете даже две карточки Reverb
// вырезаны по-разному, поэтому форма своя у каждой карточки, а не у типа.
// Чистая функция — её проверяют тесты.
//
// Набор углов: один крупный, один средний, два маленьких; какой угол
// какой — случайно, но от номера карточки: форма не меняется ни при
// перезагрузке, ни при перестановке. Крупный угол не больше 40% высоты
// карточки — иначе низкий Reverb превратился бы в таблетку и обрезал
// ручки.

import { seededRandom } from '../../core/surprise.js'

const SMALL = [6, 14]
const MEDIUM = [20, 30]
const LARGE = [40, 64]

// Число-зерно из строки: n1 → одно и то же число всегда
function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function between([lo, hi], random) {
  return Math.round(lo + (hi - lo) * random())
}

// Радиусы углов: { tl, tr, br, bl } в пикселях
export function cutRadii(id, height) {
  const random = seededRandom(hash(String(id)))
  const corners = ['tl', 'tr', 'br', 'bl']

  // Какой угол крупный, какой средний — перемешиваем
  for (let i = corners.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[corners[i], corners[j]] = [corners[j], corners[i]]
  }

  const max = Math.floor(height * 0.4)
  const sizes = [
    Math.min(max, between(LARGE, random)),
    Math.min(max, between(MEDIUM, random)),
    between(SMALL, random),
    between(SMALL, random)
  ]

  const radii = {}
  corners.forEach((corner, i) => {
    radii[corner] = sizes[i]
  })
  return radii
}
