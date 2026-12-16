import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowDown } from 'lucide-react'
import { Orbit } from './Orbit'
import { SectionJoin } from './SectionJoin'
import { Toolkit } from './Toolkit'
import { Experience } from './Experience'
import { Certifications } from './Certifications'
import { Contact } from './Contact'
import './about.css'

// Source pixels of the 1122 × 1402 portrait layers.
const W = 1122
const H = 1402
const START = 569 / W // Bridge of the nose
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

// Each chip rests on the right cheek or neck and leaves at its own pace.
// `home` is where it sits when the statue is whole, `rest` where it floats at the midpoint.
const chips = [
  { src: '/about/chip-3.webp', size: 96, home: [880, 600], rest: [1074, 762], power: 1.0, spin: 18, base: -24 },
  { src: '/about/chip-2.webp', size: 150, home: [850, 720], rest: [978, 858], power: 1.45, spin: -14, base: 8 },
  { src: '/about/chip-1.webp', size: 92, home: [800, 890], rest: [906, 1002], power: 1.9, spin: 26, base: -32 },
]

function chipStyle(c: (typeof chips)[number], p: number): CSSProperties {
  const s = (p / START) ** c.power
  const x = c.home[0] + (c.rest[0] - c.home[0]) * s
  const y = c.home[1] + (c.rest[1] - c.home[1]) * s
  const lift = clamp(s, 0, 2.5)
  return {
    left: (x / W) * 100 + '%',
    top: (y / H) * 100 + '%',
    width: (c.size / W) * 100 + '%',
    opacity: clamp((s - 0.12) * 3.2),
    rotate: c.base + c.spin * s + 'deg',
    filter: `drop-shadow(${2 + 3 * lift}px ${3 + 6 * lift}px ${2 + 4 * lift}px #3a22104a)`,
  }
}

function Reveal() {
  const [p, setP] = useState(START)
  const [touched, setTouched] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const glow = useRef<HTMLDivElement>(null)
  const heat = useRef(0)
  const live = useRef(START)
  const tick = useRef(0)
  const intro = useRef(0)

  // Light the vein section by the divider, then let it fade.
  function kindle() {
    if (reduced()) return
    heat.current = 1
    if (tick.current) return
    let last = performance.now()
    const fade = (t: number) => {
      heat.current = Math.max(0, heat.current - (t - last) / 1100)
      last = t
      glow.current?.style.setProperty('--glow', String(heat.current))
      tick.current = heat.current > 0 ? requestAnimationFrame(fade) : 0
    }
    tick.current = requestAnimationFrame(fade)
  }
  function move(value: number) {
    const v = clamp(value)
    if (v === live.current) return
    live.current = v
    setP(v)
    kindle()
  }
  function take() {
    cancelAnimationFrame(intro.current)
    intro.current = 0
    setTouched(true)
  }
  function fromPointer(e: PointerEvent) {
    const r = frame.current!.getBoundingClientRect()
    move((e.clientX - r.left) / r.width)
  }

  // A brief sweep shows the reveal. Any input takes over at once.
  useEffect(() => {
    if (reduced()) return
    const t0 = performance.now() + 1500
    const path = [START, 0.66, 0.4, START]
    const step = (t: number) => {
      const k = clamp((t - t0) / 2600)
      if (k > 0) {
        const seg = Math.min(2, Math.floor(k * 3))
        const f = k * 3 - seg
        const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2
        move(path[seg] + (path[seg + 1] - path[seg]) * e)
      }
      intro.current = k < 1 ? requestAnimationFrame(step) : 0
    }
    intro.current = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(intro.current)
      cancelAnimationFrame(tick.current)
    }
  }, [])

  function key(e: KeyboardEvent) {
    const big = e.shiftKey ? 0.1 : 0.02
    const next = {
      ArrowRight: live.current + big,
      ArrowUp: live.current + big,
      ArrowLeft: live.current - big,
      ArrowDown: live.current - big,
      PageUp: live.current + 0.1,
      PageDown: live.current - 0.1,
      Home: 0,
      End: 1,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    take()
    move(next)
  }
  const drag = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0) return
      take()
      e.currentTarget.setPointerCapture(e.pointerId)
      frame.current!.classList.add('dragging')
      fromPointer(e)
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e)
    },
    onLostPointerCapture() {
      frame.current?.classList.remove('dragging')
    },
  }
  const pct = Math.round(p * 100)
  return (
    <div className="reveal" ref={frame} style={{ '--p': p * 100 + '%' } as CSSProperties}>
      <div className="layer human">
        <img src="/about/human.webp" alt="" draggable={false} />
      </div>
      <div className="layer marble">
        <div className="shift">
          <img src="/about/marble.webp" alt="" draggable={false} />
          <div className="veins" ref={glow} aria-hidden="true" />
        </div>
      </div>
      <span className="srOnly">
        Portrait of Mohammed Fakir, half photograph and half carved marble statue with gold seams.
      </span>
      {chips.map((c) => (
        <img key={c.src} className="chip" src={c.src} alt="" draggable={false} style={chipStyle(c, p)} />
      ))}
      <div className="seam" aria-hidden="true" {...drag} />
      <button
        className="grip"
        role="slider"
        aria-label="Reveal the human portrait"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={pct + '% human, ' + (100 - pct) + '% marble'}
        onKeyDown={key}
        {...drag}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9.5 7 4.5 12l5 5M14.5 7l5 5-5 5" />
        </svg>
      </button>
      <span className={'drag' + (touched ? ' gone' : '')} aria-hidden="true">
        drag me
        <svg viewBox="0 0 110 60" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4Q12 40 98 50m-12-11 12 11-15 6" />
        </svg>
      </span>
    </div>
  )
}

// The path artwork from ink-story.svg, drawn as one continuous gesture.
function InkStory() {
  const box = useRef<HTMLDivElement>(null)
  const plane = useRef<SVGGElement>(null)
  const link = useRef<HTMLAnchorElement>(null)
  const [state, setState] = useState<'idle' | 'play' | 'done'>('idle')
  useEffect(() => {
    if (reduced()) {
      setState('done')
      return
    }
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        seen.disconnect()
        setState('play')
      },
      { threshold: 0.6 },
    )
    seen.observe(box.current!)
    return () => seen.disconnect()
  }, [])
  useEffect(() => {
    if (state !== 'done' || reduced()) return
    const g = plane.current!
    const svg = g.ownerSVGElement!
    function lean(e: globalThis.PointerEvent) {
      const r = link.current!.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2),
        dy = e.clientY - (r.top + r.height / 2)
      const d = Math.hypot(dx, dy) || 1
      const pull = 14 * Math.min(1, d / 320)
      const unit = 500 / svg.clientWidth
      g.style.transform = `translate(${(dx / d) * pull * unit}px, ${(dy / d) * pull * unit}px) rotate(${clamp(dy / 40, -7, 7)}deg)`
    }
    const rest = () => (g.style.transform = '')
    window.addEventListener('pointermove', lean, { passive: true })
    document.documentElement.addEventListener('pointerleave', rest)
    return () => {
      window.removeEventListener('pointermove', lean)
      document.documentElement.removeEventListener('pointerleave', rest)
    }
  }, [state])
  return (
    <div
      className="ink" data-ink-state={state}
      ref={box}
      onAnimationEnd={(e) => {
        if ((e.target as Element).closest('.airplane')) setState('done')
      }}
    >
      <svg
        viewBox="0 0 500 120"
        fill="none"
        stroke="#0818e3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.65"
        aria-hidden="true"
      >
        <g className="laptop">
          <path pathLength={1} d="M23 95 10 41 78 30 91 78 23 95 61 109 130 91 91 78 M24 98 61 112 128 94" />
          <path pathLength={1} d="M40 56 33 65 43 70 M55 52 50 70 M63 53 73 59 66 66 M70 100 85 96" />
        </g>
        <path
          className="thread"
          pathLength={1}
          d="M130 91 C178 111 189 42 164 56 C145 65 177 111 218 86 C229 77 212 73 216 84 Q222 95 240 84"
        />
        <path className="connections" pathLength={1} d="M240 84 270 44 294 69 271 94 240 84 M271 94 241 58 260 70 294 69 M241 58 270 44" />
        <g className="neurons" fill="#0818e3" stroke="none">
          <circle cx="240" cy="84" r="5" />
          <circle cx="241" cy="58" r="5.5" />
          <circle cx="260" cy="70" r="4.5" />
          <circle cx="270" cy="44" r="6.5" />
          <circle cx="271" cy="94" r="6" />
          <circle cx="294" cy="69" r="6" />
        </g>
        <path className="flight" pathLength={1} d="M294 69 C314 110 377 69 438 35" />
        <g className="airplane" ref={plane} stroke="#fa420d" strokeWidth="2.25">
          <path pathLength={1} d="M438 35 424 24 489 9 459 46 445 35 438 43 438 35 489 9 445 35" />
        </g>
      </svg>
      <a className="planeLink" href="#contact" aria-label="Contact Mohammed" ref={link} />
    </div>
  )
}

function Marks() {
  const cross = (
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="20" cy="20" r="11" />
      <path d="M20 0v40M0 20h40" />
    </svg>
  )
  return (
    <div className="marks" aria-hidden="true">
      <span className="cross one">{cross}</span>
      <span className="cross two">{cross}</span>
      <i className="corner tr" />
      <i className="corner bl" />
      <i className="corner br" />
      <svg className="star" viewBox="0 0 200 240" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        <path
          strokeWidth="5"
          fill="#fc460e1f"
          d="M112 6C110 70 116 96 196 110 118 122 104 138 92 236 86 140 70 126 4 124 74 110 98 86 112 6Z"
        />
        <path strokeWidth="2.2" d="M110 28C106 80 120 100 176 110M96 212C92 150 82 130 26 125" />
      </svg>
    </div>
  )
}

export function About() {
  const meter = useRef<AnalyserNode | null>(null)
  return (
    <>
    <SectionJoin into="about" />
    <section className="about" id="about" aria-labelledby="aboutTitle">
      <Orbit sparse meter={meter} scene={0} />
      <Marks />
      <div className="aboutHead">
        <h1 id="aboutTitle" aria-label="About me">
          <svg viewBox="78 -1760 7130 1760" preserveAspectRatio="none" aria-hidden="true">
            <text x="0" y="0">
              ABOUT ME
            </text>
          </svg>
        </h1>
        <svg className="brush" viewBox="0 0 600 54" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength={1} d="M6 44C120 32 330 18 586 14C600 14 594 24 560 26C470 31 340 40 268 48" />
          <path pathLength={1} d="M264 48C360 41 480 37 586 38" />
        </svg>
      </div>
      <Reveal />
      <div className="aboutStory">
        <h2>
          I’m Mohammed Fakir<span>.</span>
        </h2>
        <p className="role">Data Scientist &amp; AI Engineer</p>
        <p className="tale">
          I started out building websites. Then I got curious about what they could learn from data. Today, I
          build{' '}
          <em>
            both sides.
            <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength={1} d="M2 8C60 4 140 3 198 6" />
            </svg>
          </em>
        </p>
        <InkStory />
        <a className="pill blue cv" href="/cv.pdf" download="Mohammed-Fakir-CV.pdf">
          Download CV <ArrowDown />
        </a>
        <p className="remote">Open to remote work</p>
      </div>
    </section>
    <SectionJoin into="experience" />
    <Experience />
    <SectionJoin into="toolkit" />
    <Toolkit />
    <SectionJoin into="certifications" />
    <Certifications />
    <SectionJoin into="contact" />
    <Contact />
    </>
  )
}
