import React, { useEffect, useRef } from 'react'

import { cutRadii } from '../Fx/cutShape.js'

// Стартовый экран (задача 5.5). Браузеры (Chrome, Safari) включают звук
// только после жеста пользователя, поэтому музыка стартует по первому
// клику, касанию или клавише.
//
// Вид: интерфейс за матовым стеклом, поверх — коврик с сеткой и
// «вырезанная» карточка, как карточки эффектов. На карточке наклейки
// трёх голосов и звёздочка сэмплера, название и подсказка в стиле кнопок.
//
// status:
//   idle    — «Click anywhere to start»;
//   loading — сэмплы грузятся, наклейки подпрыгивают по очереди;
//   error   — звук не запустился, нужна перезагрузка страницы;
//   playing — экран плавно исчезает.

const TEXT = {
  idle: 'Click anywhere to start',
  loading: 'Loading sounds…',
  error: 'Sound could not start. Reload the page',
  playing: 'Click anywhere to start'
}

const STICKERS = ['lead', 'bass', 'extra']

// Высота карточки для расчёта углов: крупный угол не больше 40% от неё
const CARD_HEIGHT = 300
const CUT = cutRadii('start', CARD_HEIGHT)

export default function StartOverlay({ status, handleStart }) {
  const button = useRef(null)

  useEffect(() => {
    if (status === 'idle') button.current?.focus({ preventScroll: true })
  }, [status])

  const classes = ['StartOverlay', `is-${status}`]
  const cut = {
    '--r-tl': `${CUT.tl}px`,
    '--r-tr': `${CUT.tr}px`,
    '--r-br': `${CUT.br}px`,
    '--r-bl': `${CUT.bl}px`
  }

  return (
    <div className={classes.join(' ')} aria-hidden={status === 'playing'}>
      <button
        ref={button}
        type="button"
        className="StartOverlay-button"
        // pointerup и click — жесты, после которых Safari и Chrome
        // разрешают звук; pointerdown в Safari на тач-экранах не считается
        onClick={handleStart}
        disabled={status !== 'idle'}
        tabIndex={status === 'playing' ? -1 : 0}
      >
        <span className="StartOverlay-card" style={cut}>
          <span className="StartOverlay-stickers" aria-hidden="true">
            {STICKERS.map((voice) => (
              <span
                key={voice}
                className={`StartOverlay-sticker StartOverlay-sticker-${voice}`}
              />
            ))}
            <span className="StartOverlay-star">*</span>
          </span>
          <span className="StartOverlay-title text-voice">confettynth</span>
          <span className="StartOverlay-hint text-button">{TEXT[status]}</span>
        </span>
      </button>
    </div>
  )
}
