import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowUpRight, Keyboard, Volume2, VolumeX } from 'lucide-react'
import skills from './skills.json'
import { useSound } from './sound'
import './toolkit.css'

type Skill = (typeof skills)[number]

// All outlines and hit areas use the native coordinates of the same photograph.
// Keep the button fixed while its keycap moves, especially on touch screens.
const HW = 1402
const HH = 1122
const BOARD = '/toolkit/keyboard.png'
type KeyShape = {
  // Center of the printed face and visible silhouette.
  x: number
  y: number
  outline: string
  // Trim the neighboring key and its reflection from the raised underside.
  edge?: string
  w?: number
  h?: number
}
const KEYS: KeyShape[] = [
  { x: 340, y: 328, outline: 'M206 300 Q201 276 241 255 Q250 249 263 248 L387 234 Q421 231 428 265 L457 414 Q462 438 454 436 Q445 430 428 433 L294 446 Q270 448 244 467 Q235 470 232 449 Z',
    edge: 'M231 432 Q234 450 252 448 L439 429 Q459 427 456 408 l0 -260 h-300 Z' },
  { x: 557, y: 304, outline: 'M430 268 Q426 246 468 225 L597 208 Q639 203 645 239 L676 387 Q679 411 673 410 L656 408 L523 422 Q502 423 476 442 Q464 446 459 424 Z',
    edge: 'M458 412 Q461 427 480 425 L658 405 Q676 403 674 387 l0 -260 h-300 Z' },
  { x: 774, y: 271, outline: 'M646 240 Q641 218 684 199 L813 184 Q853 179 861 214 L893 367 Q895 381 890 386 L872 385 L747 397 Q722 399 700 416 Q684 422 679 399 Z',
    edge: 'M678 386 Q681 403 698 401 L874 382 Q895 380 892 364 l0 -260 h-300 Z' },
  { x: 997, y: 250, outline: 'M863 218 Q857 198 900 175 L1037 159 Q1068 156 1076 189 L1105 344 Q1107 360 1103 362 L971 375 Q951 377 925 395 Q905 404 896 380 Z',
    edge: 'M894 364 Q898 381 915 379 L1087 359 Q1105 357 1103 341 l0 -260 h-300 Z' },
  { x: 372, y: 524, outline: 'M238 491 Q234 468 283 450 L429 434 Q461 430 469 462 L497 608 Q501 627 494 629 L477 626 L324 642 Q302 645 278 663 Q266 668 263 644 Z',
    edge: 'M262 625 Q265 646 284 644 L481 623 Q498 621 496 605 l0 -260 h-300 Z' },
  { x: 602, y: 504, outline: 'M471 465 Q467 443 517 424 L654 410 Q688 405 695 438 L723 585 Q726 603 720 607 L699 604 L568 617 Q546 618 518 638 Q504 644 500 622 Z',
    edge: 'M499 603 Q502 622 520 620 L708 600 Q724 598 722 581 l0 -260 h-300 Z' },
  { x: 831, y: 484, outline: 'M697 442 Q692 416 744 399 L872 386 Q910 382 917 415 L947 563 Q950 581 944 584 L926 581 L788 595 Q772 597 747 614 Q731 621 726 596 Z',
    edge: 'M726 583 Q729 599 748 597 L928 578 Q948 576 946 559 l0 -260 h-300 Z' },
  { x: 1052, y: 458, outline: 'M919 417 Q913 397 966 378 L1098 363 Q1134 360 1141 395 L1175 539 Q1179 558 1173 560 L1155 558 L1019 573 Q998 575 973 592 Q953 602 950 574 Z',
    edge: 'M949 561 Q952 577 970 575 L1156 555 Q1177 553 1173 536 l0 -260 h-300 Z' },
  { x: 419, y: 722, outline: 'M271 689 Q266 663 318 645 L471 628 Q504 624 512 660 L540 807 Q543 825 536 826 L363 843 Q346 845 317 863 Q301 868 299 847 Z',
    edge: 'M298 825 Q301 847 321 845 L523 823 Q542 821 539 803 l0 -260 h-300 Z' },
  { x: 650, y: 704, outline: 'M514 666 Q508 640 557 621 L692 606 Q732 601 738 635 L766 787 Q768 805 762 805 L547 825 Q542 823 541 808 Z',
    edge: 'M540 806 Q544 824 561 822 L749 801 Q767 799 764 782 l0 -260 h-300 Z' },
  { x: 874, y: 680, outline: 'M739 642 Q733 615 784 597 L920 583 Q956 579 964 610 L994 766 Q997 783 990 786 Q966 787 938 809 Q920 790 893 793 L770 804 Z',
    edge: 'M765 774 Q768 799 787 797 L975 777 Q995 775 992 755 l0 -260 h-300 Z' },
  { x: 1106, y: 657, outline: 'M966 621 Q960 594 1010 576 L1150 560 Q1189 555 1196 588 L1228 742 Q1231 763 1223 765 L1138 773 Q1108 775 1091 792 Q1080 778 1056 780 L998 786 Z',
    edge: 'M994 754 Q997 782 1016 780 L1208 760 Q1230 758 1226 738 l0 -260 h-300 Z' },
]
const SPACE: KeyShape = { x: 630, y: 889, w: 626, h: 132, outline: 'M307 891 Q300 871 351 848 L895 794 Q926 790 933 820 L954 916 Q959 942 932 943 L357 995 Q329 996 325 977 Z' }
const ARROWS: KeyShape[] = [
  { x: 1026, y: 851, w: 150, h: 142, outline: 'M938 822 Q932 801 978 790 L1057 781 Q1088 779 1093 808 L1112 900 Q1116 925 1095 926 L979 938 Q960 941 956 920 Z' },
  { x: 1182, y: 834, w: 150, h: 142, outline: 'M1094 807 Q1089 785 1129 776 L1211 766 Q1240 762 1247 792 L1266 888 Q1270 910 1250 912 L1137 923 Q1119 925 1114 905 Z' },
]
const keyBounds = ({ x, y, w = 214, h = 194 }: KeyShape): [number, number, number, number] =>
  [x - w / 2, y - h / 2, w, h]
const CODES = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV']
// Clockwise from Python's group.
const GROUPS = ['Data Science', 'Full Stack', 'DevOps', 'AI']
const mod = (n: number, m: number) => ((n % m) + m) % m
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: (x / HW) * 100 + '%',
  top: (y / HH) * 100 + '%',
  width: (w / HW) * 100 + '%',
  height: (h / HH) * 100 + '%',
})
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// A short filtered noise burst. Nothing is created until sound is switched on.
function useClicks() {
  const ctx = useRef<AudioContext>()
  const noise = useRef<AudioBuffer>()
  const [on, setOn] = useSound()
  function prepare() {
    if (!ctx.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      ctx.current = new Ctx()
      const len = Math.round(ctx.current.sampleRate * 0.04)
      noise.current = ctx.current.createBuffer(1, len, ctx.current.sampleRate)
      const data = noise.current.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.12))
    }
    ctx.current.resume().catch(() => {})
  }
  function toggle() {
    if (!on) prepare()
    setOn(!on)
  }
  function click(volume = 0.5, pitch = 2600, delay = 0) {
    if (!on) return
    // Sound may have been switched on in the Career Reel.
    if (!ctx.current) prepare()
    const c = ctx.current
    if (!c || !noise.current) return
    const src = c.createBufferSource()
    src.buffer = noise.current
    const band = c.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = pitch
    band.Q.value = 1.4
    const gain = c.createGain()
    gain.gain.value = volume
    src.connect(band).connect(gain).connect(c.destination)
    src.start(c.currentTime + delay)
  }
  useEffect(() => () => void ctx.current?.close(), [])
  return { on, toggle, click }
}

function Cap({ shape, id }: { shape: KeyShape; id: string }) {
  const { x, y, outline, edge } = shape
  const viewBox = keyBounds(shape).join(' ')
  const cut = 'url(#tk-' + id + ')'
  return (
    <>
      <svg className="well" viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id={'tk-' + id}><path d={outline} /></clipPath>
        </defs>
        <g clipPath={cut}>
          <path d={outline} fill="#170d08" />
          {edge && (
            <g transform={`translate(${x} ${y}) rotate(-6)`}>
              <image x="-96" y="-49" width="180" height="173" href="/toolkit/switch.webp" />
              <ellipse className="glow" cx="-7" cy={y < 350 ? 77 : 103} rx="110" ry="55" fill="url(#tk-light)" />
            </g>
          )}
        </g>
      </svg>
      <svg className="cap" viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true">
        {edge && <defs><clipPath id={'tk-rim-' + id}><path d={edge} /></clipPath></defs>}
        <g clipPath={cut}>
          <image href={BOARD} width={HW} height={HH}
            style={edge ? { '--rim': 'url(#tk-rim-' + id + ')' } as CSSProperties : undefined} />
          <path className="tint" d={outline} fill="var(--blue)" />
        </g>
      </svg>
    </>
  )
}

export function Toolkit() {
  const [sel, setSel] = useState(0)
  const [turns, setTurns] = useState(0) // Knob position, counted in quarter steps
  const [drag, setDrag] = useState(0) // Live knob offset in degrees while dragging
  const [news, say] = useState('')
  const [commit, setCommit] = useState(0)
  const [receipt, showReceipt] = useState(false)
  const memory = useRef<Record<string, number>>({ 'Data Science': 0, AI: 1, 'Full Stack': 4, DevOps: 8 })
  const deck = useRef<HTMLDivElement>(null)
  const knob = useRef({ last: 0, acc: 0, moved: 0 })
  const sound = useClicks()
  const skill: Skill = skills[sel]
  const group = GROUPS[mod(turns, 4)]

  function animate(el: Element | null | undefined) {
    if (!el || still()) return
    const cap = el.querySelector('.cap'),
      glow = el.querySelector('.glow')
    // Down in 65 ms, rebound over 130 ms.
    const timing = { duration: 195, easing: 'linear' }
    cap?.animate(
      [
        { visibility: 'visible', transform: 'translateY(0)', easing: 'cubic-bezier(.4,0,1,1)' },
        { visibility: 'visible', transform: 'translateY(5%) scale(.985)', offset: 1 / 3, easing: 'cubic-bezier(.2,.9,.3,1.3)' },
        { visibility: 'visible', transform: 'translateY(0)' },
      ],
      timing,
    )
    glow?.animate([{}, { opacity: 1, filter: 'brightness(1.9)', offset: 1 / 3 }, {}], { duration: 330 })
    sound.click(0.55, 2700)
    sound.click(0.22, 1900, 0.075)
  }
  function select(i: number) {
    const s = skills[i]
    memory.current[s.group] = i
    setSel(i)
    // Turn the knob the short way to the skill's group.
    setTurns((t) => {
      let d = mod(GROUPS.indexOf(s.group) - mod(t, 4), 4)
      if (d === 3) d = -1
      return t + d
    })
    say(`${s.name}, ${s.group}. ${i + 1} of ${skills.length}.`)
  }
  function press(i: number) {
    animate(deck.current?.querySelector(`[data-key="${i}"]`))
    select(i)
  }
  function step(d: number) {
    animate(deck.current?.querySelector(d < 0 ? '.arrow.prev' : '.arrow.next'))
    select(mod(sel + d, skills.length))
  }
  function turn(d: number) {
    const t = turns + d
    const g = GROUPS[mod(t, 4)]
    const i = memory.current[g]
    setTurns(t)
    setSel(i)
    say(`${g}. ${skills[i].name} selected, ${i + 1} of ${skills.length}.`)
    sound.click(0.3, 4200)
  }
  function fire() {
    animate(deck.current?.querySelector('.space'))
    setCommit((n) => n + 1)
    showReceipt(true)
    say('Commit made.')
  }
  useEffect(() => {
    if (!receipt) return
    const t = setTimeout(() => showReceipt(false), 3000)
    return () => clearTimeout(t)
  }, [receipt, commit])

  function onKey(e: KeyboardEvent<HTMLElement>) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const t = e.target as HTMLElement
    if (t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      step(e.key === 'ArrowLeft' ? -1 : 1)
      return
    }
    const i = CODES.indexOf(e.code)
    if (i >= 0) {
      e.preventDefault()
      press(i)
    } else if (e.code === 'Space' && t === deck.current) {
      // Buttons keep their own Space and Enter.
      e.preventDefault()
      fire()
    }
  }

  function angle(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
  }
  const dial = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      knob.current = { last: angle(e), acc: 0, moved: 0 }
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const k = knob.current
      const a = angle(e)
      const d = mod(a - k.last + 180, 360) - 180
      k.last = a
      k.acc += d
      k.moved += Math.abs(d)
      if (k.acc >= 45) {
        turn(1)
        k.acc -= 90
      } else if (k.acc <= -45) {
        turn(-1)
        k.acc += 90
      }
      setDrag(k.acc)
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      if (e.currentTarget.hasPointerCapture(e.pointerId) && knob.current.moved < 10) turn(1)
    },
    onLostPointerCapture() {
      setDrag(0)
    },
  }
  function knobKey(e: KeyboardEvent<HTMLButtonElement>) {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      e.stopPropagation()
      turn(mod((e.key === 'Home' ? 0 : 3) - mod(turns, 4), 4))
      return
    }
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) turn(d)
  }

  const cta = skill.href.startsWith('#experience') ? 'View experience' : 'View project'
  const nameSize = Math.min(112, 470 / (skill.name.length * 0.56))
  const bigSize = Math.min(118, 191 / (skill.highlight.length * 0.48))
  return (
    <section id="toolkit" className="toolkit" aria-labelledby="toolkitTitle" onKeyDown={onKey}>
      <h2 id="toolkitTitle" aria-label="My toolkit">
        <svg viewBox="78 -1760 8360 1760" preserveAspectRatio="none" aria-hidden="true">
          <text x="0" y="0">
            MY TOOLKIT
          </text>
        </svg>
      </h2>
      <div className="tkMarks" aria-hidden="true">
        <svg className="tkBrush" viewBox="0 0 620 50" preserveAspectRatio="none">
          <path pathLength={1} d="M6 46Q335 -10 612 18" />
          <path pathLength={1} d="M224 48Q426 9 610 18" />
        </svg>
        <svg className="tkStar" viewBox="0 0 200 240" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
          <path strokeWidth="5" fill="#fc460e1f" d="M112 6C110 70 116 96 196 110 118 122 104 138 92 236 86 140 70 126 4 124 74 110 98 86 112 6Z" />
          <path strokeWidth="2.2" d="M110 28C106 80 120 100 176 110M96 212C92 150 82 130 26 125" />
        </svg>
        <svg className="tkCross" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="20" cy="20" r="11" />
          <path d="M20 0v40M0 20h40" />
        </svg>
        <i className="corner tr" />
        <i className="corner bl" />
        <i className="corner br" />
        <p className="note">
          press
          <br />a key
          <svg viewBox="0 0 110 60" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 6Q4 52 98 38m-14-12 14 12-16 9" />
          </svg>
        </p>
      </div>

      <div className="stage">
        {/* Continue along the center of the braid in native board coordinates. */}
        <svg className="squiggle" viewBox="-400 0 480 320" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="tk-wire" gradientUnits="userSpaceOnUse" x1="0" x2="66">
              <stop stopColor="currentColor" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M-396 245 C-260 255 -157 272 -116 213 C-69 145 -112 112 -137 166 C-156 207 -119 256 -62 252 C4 248 22 204 66 145"
            stroke="url(#tk-wire)" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <div
          className={'deck' + (receipt ? ' wave' : '')}
          ref={deck}
          tabIndex={0}
          role="group"
          aria-label="Skill keyboard. Press a letter key, the arrow keys, or Space."
          data-group={group}
        >
          <div className={'receipt' + (receipt ? ' out' : '')} style={box(666, 128, 470, 205)} aria-hidden="true">
            <div>
              <b>Commit made.</b>
              <code>git commit -m 'made it click'</code>
              <small>[main 4f1c2e9] 1 file changed</small>
            </div>
          </div>
          <span className="housing"><img src={BOARD} alt="" draggable={false} /></span>
          <svg width="0" height="0" aria-hidden="true">
            <defs>
              <radialGradient id="tk-light">
                <stop stopColor="#fff" />
                <stop offset=".2" stopColor="#afffff" />
                <stop offset=".4" stopColor="#007aff" stopOpacity=".95" />
                <stop offset=".65" stopColor="#0023ff" stopOpacity=".65" />
                <stop offset="1" stopColor="#1200ff" stopOpacity="0" />
              </radialGradient>
            </defs>
          </svg>
          {skills.map((s, i) => {
            const row = Math.floor(i / 4)
            return (
              <button
                key={s.key}
                data-key={i}
                className={'key' + (i === sel ? ' on' : '') + (row === 0 ? ' topRow' : '')}
                style={{ ...box(...keyBounds(KEYS[i])), '--d': (i % 4 + row) * 70 + 'ms' } as CSSProperties}
                aria-pressed={i === sel}
                aria-label={`${s.name}, ${s.group}`}
                onClick={() => press(i)}
              >
                <Cap shape={KEYS[i]} id={s.key} />
                {i === sel && row === 0 && (
                  <svg className="keyRays" viewBox="0 0 64 48" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 25 12 5M25 31 40 10M39 43 60 33" />
                  </svg>
                )}
                <kbd className="keyHint">{s.key}</kbd>
              </button>
            )
          })}
          <button className="space" style={box(...keyBounds(SPACE))} aria-label="Commit" onClick={fire}>
            <Cap shape={SPACE} id="space" />
            <kbd className="keyHint">Space</kbd>
          </button>
          {ARROWS.map((a, i) => (
            <button
              key={i}
              className={'arrow ' + (i ? 'next' : 'prev')}
              style={box(...keyBounds(a))}
              aria-label={i ? 'Next skill' : 'Previous skill'}
              onClick={() => step(i ? 1 : -1)}
            >
              <Cap shape={a} id={'arrow-' + i} />
              <kbd className="keyHint">{i ? '→' : '←'}</kbd>
            </button>
          ))}
          <button
            className="knob"
            style={box(1101, 133, 184, 188)}
            role="slider"
            aria-label="Skill group"
            aria-valuemin={0}
            aria-valuemax={3}
            aria-valuenow={mod(turns, 4)}
            aria-valuetext={group}
            onKeyDown={knobKey}
            onClick={(e) => {
              if (e.detail === 0) turn(1) // Enter or Space on the focused knob
            }}
            {...dial}
          >
            <span className={'dialFace' + (drag ? ' turning' : '')} style={{ rotate: turns * 90 - 135 + drag + 'deg' }} aria-hidden="true">
              <i />
            </span>
          </button>
          <span className="led" style={box(1188, 354, 34, 34)} aria-hidden="true" />
        </div>
      </div>

      <div className="evidence">
        <p className="count">
          <span>{String(sel + 1).padStart(2, '0')} / {skills.length}</span>
          <span aria-hidden="true">•</span>
          <span>{skill.group}</span>
        </p>
        <div className={skill.copy.length > 110 ? 'swap compact' : 'swap'} key={sel}>
          <h3 style={{ '--fit': nameSize } as CSSProperties}>
            {skill.name}
            <span>.</span>
          </h3>
          <p className="copy">{skill.copy}</p>
          <hr />
          <p className="practice">In practice</p>
          <div className="result">
            <strong style={{ '--fit': bigSize } as CSSProperties}>
              <b>{skill.highlight}</b>
              <svg viewBox="0 0 240 130" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength={1} d="M150 10C80 2 14 30 8 72 2 112 92 128 164 118 224 108 240 64 222 36 204 10 140 4 96 12" />
              </svg>
            </strong>
            <span>{skill.caption}</span>
          </div>
          <a className="pill blue cta" href={skill.href}>
            {cta} <ArrowUpRight />
          </a>
        </div>
      </div>

      <div className="tkStrip">
        <p>
          <Keyboard aria-hidden="true" />
          Click a key or use <kbd aria-label="left arrow">←</kbd> <kbd aria-label="right arrow">→</kbd>
        </p>
        <button className="sound" aria-pressed={sound.on} onClick={sound.toggle}>
          {sound.on ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          {sound.on ? 'Sound on' : 'Sound off'}
        </button>
      </div>
      <p className="srOnly" aria-live="polite">
        {news}
      </p>
    </section>
  )
}
