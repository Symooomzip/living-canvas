import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './press.css'

// First visit: the hero is "printed" one ink at a time, like a risograph poster.
// Each plate is laid exactly over the hero's own headline, sun and underline, so
// when the press marks are trimmed away the real hero is already underneath.

const KEY = 'mf:printed'
const forced = () => import.meta.env.DEV && new URLSearchParams(location.search).has('press')
// Development only: ?press=62 holds the press at 62% to look at a stage.
const hold = () => (import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('press')) || 0 : 0)

export function shouldPress() {
  if (forced()) return true
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  // A shared link to a section goes straight there.
  if (location.hash && !['#', '#home'].includes(location.hash)) return false
  try {
    return !localStorage.getItem(KEY)
  } catch {
    return false
  }
}

type Box = { left: number; top: number; width: number; height: number }
type Layout = { first?: Box; last?: Box; sun?: Box; underline?: Box; sunBg?: string }

// The plates print as the real loading passes each mark.
const PLATES = [
  { ink: 'blue', at: 30, label: 'Inking blue' },
  { ink: 'orange', at: 62, label: 'Inking orange' },
  { ink: 'black', at: 86, label: 'Inking black' },
] as const

function measure(): Layout {
  const box = (sel: string) => {
    const el = document.querySelector(sel)
    if (!el) return undefined
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  }
  // The sun is turned -12deg, so take its untransformed box and turn the copy the same way.
  const sun = document.querySelector<HTMLElement>('.hero .sun')
  const parent = sun?.offsetParent?.getBoundingClientRect()
  return {
    first: box('.hero h1 .first'),
    last: box('.hero h1 .last'),
    sun:
      sun && parent
        ? { left: parent.left + sun.offsetLeft, top: parent.top + sun.offsetTop, width: sun.offsetWidth, height: sun.offsetHeight }
        : undefined,
    underline: box('.hero .underline'),
    sunBg: sun ? getComputedStyle(sun).background : undefined,
  }
}

// Real progress, in order: fonts (to 30%), the hero's images (to 80%), the page (to 100%).
function track(report: (p: number) => void) {
  let cancelled = false
  const set = (p: number) => !cancelled && report(p)
  ;(async () => {
    await Promise.race([
      Promise.all(
        ['400 100px Anton', '500 16px "IBM Plex Mono"', '700 16px "DM Sans Variable"'].map((f) =>
          document.fonts.load(f).catch(() => undefined),
        ),
      ).then(() => document.fonts.ready),
      wait(3000),
    ])
    set(30)
    // Images inside the hero (the portrait), plus the chrome ribbon behind them.
    await frame()
    const imgs = [...document.querySelectorAll<HTMLImageElement>('.hero img')]
    let done = 0
    await Promise.race([
      Promise.all(
        imgs.map((img) =>
          (img.complete ? Promise.resolve() : img.decode()).catch(() => undefined).then(() => {
            done++
            set(30 + (50 * done) / Math.max(1, imgs.length))
          }),
        ),
      ),
      wait(4000),
    ])
    set(80)
    // The rest of the page: never wait long for images far below the fold.
    if (document.readyState !== 'complete')
      await Promise.race([new Promise((r) => addEventListener('load', r, { once: true })), wait(2500)])
    set(100)
  })()
  return () => {
    cancelled = true
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise((r) => requestAnimationFrame(r))

export function Press({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0) // The counter on screen
  const [layout, setLayout] = useState<Layout>({})
  const [stage, setStage] = useState<'printing' | 'printed' | 'trimming'>('printing')
  const real = useRef(0)
  const skip = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const finish = useRef(onDone)
  finish.current = onDone

  // Lock the page under the sheet, and let the loader's underline stand in for the hero's.
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('pressing', 'pressed')
    return () => html.classList.remove('pressing')
  }, [])

  useEffect(() => {
    const place = () => setLayout(measure())
    place()
    addEventListener('resize', place)
    const stop = track((p) => (real.current = Math.max(real.current, p)))
    // The counter follows the real progress, but no faster than a full run in ~1.7 s,
    // so each ink has a moment to land even from a warm cache.
    let last = performance.now(),
      value = 0,
      raf = 0
    const tick = (now: number) => {
      const dt = Math.min(250, now - last) / 1000 // Slow devices still finish on time
      last = now
      const target = skip.current ? 100 : hold() ? Math.min(hold(), real.current) : real.current
      value = Math.min(target, value + dt * (skip.current ? 900 : 60))
      setShown(value)
      const held = !skip.current && hold() && value >= hold()
      raf = value < 100 && !held ? requestAnimationFrame(tick) : 0
    }
    raf = requestAnimationFrame(tick)
    // Any input skips; restart the counter if it was paused (the development hold).
    const hurry = () => {
      skip.current = true
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach((e) => addEventListener(e, hurry, { passive: true }))
    // Safety net: whatever stalls, the site is never held behind the sheet for long.
    const limit = hold() ? 0 : window.setTimeout(hurry, 7000)
    return () => {
      stop()
      clearTimeout(limit)
      cancelAnimationFrame(raf)
      removeEventListener('resize', place)
      events.forEach((e) => removeEventListener(e, hurry))
    }
  }, [])

  // Printed: hold a beat, then trim the sheet away.
  useEffect(() => {
    if (shown >= 100 && stage === 'printing') setStage('printed')
  }, [shown, stage])
  useEffect(() => {
    if (stage !== 'printed') return
    const t = setTimeout(
      () => {
        setLayout(measure()) // The hero may have shifted a touch with the pointer
        setStage('trimming')
      },
      skip.current ? 0 : 380,
    )
    return () => clearTimeout(t)
  }, [stage])
  useEffect(() => {
    if (stage !== 'trimming') return
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      // Private mode: it simply prints again next time.
    }
    const t = setTimeout(() => finish.current(), skip.current ? 380 : 900)
    return () => clearTimeout(t)
  }, [stage])

  const inked = (at: number) => shown >= at
  const current = [...PLATES].reverse().find((p) => inked(p.at))
  const label = stage !== 'printing' ? 'Printed' : current ? current.label : 'Warming up the press'
  const pos = (b?: Box) => (b ? { left: b.left, top: b.top, width: b.width, height: b.height } : { display: 'none' })

  // Rendered into <body>: the page's container queries would otherwise trap a fixed sheet.
  return createPortal(
    <>
    <div className={'press ' + stage + (skip.current ? ' hurried' : '')} ref={root} aria-hidden="true">
      <div className="pressPaper" />

      {/* Orange plate, part one: the halftone sun sits under the headline, as in the hero */}
      <div className={'plate orange' + (inked(62) ? ' on' : '')}>
        <div className="pressSun" style={{ ...pos(layout.sun), background: layout.sunBg }} />
      </div>

      {/* Blue plate: the headline, exactly where the hero sets it */}
      <div className={'plate blue' + (inked(30) ? ' on' : '')}>
        <svg className="pressWord" style={pos(layout.first)} viewBox="78 -1760 9011 1760" preserveAspectRatio="none">
          <text x="0" y="0">
            MOHAMMED
          </text>
        </svg>
        <svg className="pressWord" style={pos(layout.last)} viewBox="78 -1760 3934 1760" preserveAspectRatio="none">
          <text x="0" y="0">
            FAKIR
          </text>
        </svg>
      </div>

      {/* Orange plate, part two: the underline crosses over the letters */}
      <div className={'plate orange' + (inked(62) ? ' on' : '')}>
        <svg className="pressUnderline" style={pos(layout.underline)} viewBox="0 0 620 80" preserveAspectRatio="none">
          <path
            d="M15 56C-61 37 282 -5 315 12C358 35 204 89 161 67C123 47 436 19 609 61"
            fill="none"
            stroke="currentColor"
            strokeWidth="5.6"
            strokeLinecap="round"
            pathLength="1"
          />
        </svg>
      </div>

      {/* Black plate: the press sheet's own marks, trimmed off at the end */}
      <div className={'plate black pressMarks' + (inked(86) ? ' on' : '')}>
        <i className="crop tl" />
        <i className="crop tr" />
        <i className="crop bl" />
        <i className="crop br" />
        <i className="reg l" />
        <i className="reg r" />
      </div>

      <div className="pressTicket pressMarks">
        <span>Job Nº 2026 · Portfolio</span>
        <span>Mohammed Fakir</span>
        <span>Data Scientist &amp; AI Engineer</span>
      </div>
      <div className="pressBar pressMarks">
        {PLATES.map((p) => (
          <i key={p.ink} className={p.ink + (inked(p.at) ? ' on' : '')} />
        ))}
      </div>
      <div className="pressCount pressMarks">
        <span>{label}</span>
        <b>{String(Math.floor(shown)).padStart(3, '0')}%</b>
      </div>
      <div className="pressSkip pressMarks">Click to skip</div>
    </div>
    <span className="srOnly" role="status">
      {stage === 'printing' ? 'Loading the portfolio' : 'Loaded'}
    </span>
    </>,
    document.body,
  )
}
