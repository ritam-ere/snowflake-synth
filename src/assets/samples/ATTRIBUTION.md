# Сэмплы инструментов

Сэмплы взяты из [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) (Benjamin Gleitzman), набор **Fluid Soundfont**. Он сгенерирован из FluidR3_GM.sf2 и распространяется по лицензии [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/us/).

| Папка | Инструмент General MIDI | Ноты | Голос |
| --- | --- | --- | --- |
| `electric-piano/` | electric_piano_1 | Eb3, Gb3, A3, C4, Eb4, Gb4 | lead: Whirly (D3–F4) |
| `celesta/` | celesta | Eb3, Gb3, A3, C4, Eb4, Gb4 | lead: Celesta |
| `music-box/` | music_box | Eb3, Gb3, A3, C4, Eb4, Gb4 | lead: Music box |
| `vibraphone/` | vibraphone | Eb3, Gb3, A3, C4, Eb4, Gb4 | lead: Vibraphone |
| `church-organ/` | church_organ | Gb1, A1, C2, Eb2, Gb2, A2, C3 | bass: Church organ (F1–C3) |
| `warm-pad/` | pad_2_warm | Gb1, A1, C2, Eb2, Gb2, A2, C3 | bass: Warm pad |
| `harp/` | orchestral_harp | Gb1, A1, C2, Eb2, Gb2, A2, C3 | bass: Harp |
| `fm-piano/` | electric_piano_2 | Eb4, Gb4, A4, C5, Eb5, Gb5 | extra: FM piano (D4–F5) |
| `glockenspiel/` | glockenspiel | Eb4, Gb4, A4, C5, Eb5, Gb5 | extra: Glockenspiel |
| `kalimba/` | kalimba | Eb4, Gb4, A4, C5, Eb5, Gb5 | extra: Kalimba |

Ноты взяты с шагом в малую терцию, чтобы покрыть диапазон голоса. Промежуточные ноты `Tone.Sampler` получает транспонированием. Длительность каждого файла около 3,2 с, формат mp3 128 kbps.

Два инструмента синтезируются и сэмплов не требуют: FM keys (`Tone.FMSynth`, голос extra) и Soft sine (`Tone.Synth`, голос bass).

Сэмплы лежат статикой и загружаются только когда инструмент выбран, поэтому стартовая загрузка не растёт от числа инструментов.

# Звуки сэмплера

Три коротких звука для сэмплера (папка `sampler/`) взяты с [Freesound](https://freesound.org). Все три — под лицензией [Creative Commons 0](https://creativecommons.org/publicdomain/zero/1.0/): их можно использовать свободно, указывать автора не обязательно, но мы указываем.

| Файл | Запись на Freesound | Автор | Звук |
| --- | --- | --- | --- |
| `sampler/scissors.mp3` | [Scissors Snap](https://freesound.org/s/162900/) | qubodup | щелчок ножниц |
| `sampler/paper.mp3` | [paper rip_quick](https://freesound.org/s/119874/) | kbnevel | рвущаяся бумага |
| `sampler/glass.mp3` | [clink](https://freesound.org/s/426596/) | MootMcnoodles | звон бокала |

Файлы — mp3-версии высокого качества (128 kbps), которые Freesound отдаёт для прослушивания; скачаны без изменений. Тишина в начале записей и разница в громкости убираются при воспроизведении (`src/core/sampler.js`).

Звон бокала уже в тональности мелодии: основной тон 1046 Гц — до (C6), самый заметный обертон — фа (F7). Обе ноты входят в фа мажор, поэтому бокал не подстраивается.
