// Звуки сэмплера (задача 3.1 ТЗ второго модуля): ножницы, рваная бумага,
// бокалы. Это данные для звука и интерфейса, сами файлы лежат в
// src/assets/samples/sampler/ (источники — в ATTRIBUTION.md рядом).
//
// Файлы — как скачаны с Freesound, без правок. Что нужно поправить,
// делается при воспроизведении:
//   offset — с какой секунды играть: в начале записей тишина, а удар
//            должен звучать сразу по нажатию (5 мс запаса до атаки);
//   gainDb — выравнивание громкости: пик каждого звука доводится до 0.9.
// Замеры сделаны по самим файлам (атака — первый отсчёт громче 5% пика).

export const SAMPLER_IDS = ['scissors', 'paper', 'glass']

// Ступени фа мажора по высоте внутри октавы (0 — до): F G A B♭ C D E
export const F_MAJOR = [5, 7, 9, 10, 0, 2, 4]

export const SAMPLER_SOUNDS = {
  scissors: {
    label: 'Scissors',
    file: 'sampler/scissors.mp3',
    // атака 0.042 с, пик 0.928
    offset: 0.037,
    gainDb: -0.3,
    source: {
      title: 'Scissors Snap',
      author: 'qubodup',
      url: 'https://freesound.org/s/162900/'
    }
  },
  paper: {
    label: 'Paper',
    file: 'sampler/paper.mp3',
    // атака 0.268 с, пик 0.927
    offset: 0.263,
    gainDb: -0.3,
    source: {
      title: 'paper rip_quick',
      author: 'kbnevel',
      url: 'https://freesound.org/s/119874/'
    }
  },
  glass: {
    label: 'Glasses',
    file: 'sampler/glass.mp3',
    // атака 0.213 с, пик 0.258 — запись тихая
    offset: 0.208,
    gainDb: 10.9,
    // Основной тон звона 1046 Гц — до третьей октавы (C6, MIDI 84),
    // самый заметный обертон 2793 Гц — фа (F7, MIDI 101). Обе ноты есть
    // в фа мажоре, поэтому бокал не подстраивается
    midi: 84,
    detune: 0,
    source: {
      title: 'clink',
      author: 'MootMcnoodles',
      url: 'https://freesound.org/s/426596/'
    }
  }
}

// Лицензия всех трёх записей
export const SAMPLER_LICENSE = {
  name: 'CC0 1.0',
  url: 'https://creativecommons.org/publicdomain/zero/1.0/'
}

// Нота (MIDI) входит в фа мажор
export function inFMajor(midi) {
  const pitchClass = ((Math.round(midi) % 12) + 12) % 12
  return F_MAJOR.includes(pitchClass)
}

// Следующий звук сэмплера (задача 3.2): случайный из трёх, но не тот же,
// что прозвучал последним, — при удержании выходит маленький ритм, а не
// пулемёт. random — функция 0–1, в тестах подставляется своя
export function nextSound(last, random = Math.random) {
  const pool = SAMPLER_IDS.filter((id) => id !== last)
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
  return pool[index]
}
