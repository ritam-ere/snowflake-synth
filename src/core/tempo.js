// Темп мелодии (задача 1.1 ТЗ второго модуля). Чистые функции без звука:
// пределы темпа и перевод долей такта в секунды при заданном темпе.

export const TEMPO = { min: 60, max: 140, default: 80 }

// Целое число BPM в пределах 60–140; не число → null (действие не меняет
// состояние)
export function clampTempo(bpm) {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return null
  return Math.min(TEMPO.max, Math.max(TEMPO.min, Math.round(bpm)))
}

// Длительность доли такта в секундах: '4n' — четверть, '8n' — восьмая,
// '2n' — половинная. Четверть при 60 BPM длится ровно секунду
export function noteSeconds(value, bpm) {
  const match = /^(\d+)n$/.exec(String(value))
  if (!match) throw new Error(`Неизвестная длительность «${value}»`)
  return 240 / (bpm * Number(match[1]))
}
