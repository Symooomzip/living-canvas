import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Orbit } from './Orbit'
import { playLoop } from './audio'

function Lettering() {
  // The two words share fixed cap lines, even when the available width changes.
  return (
    <h1 aria-label="Mohammed Fakir">
      <svg className="first" viewBox="78 -1760 9011 1760" preserveAspectRatio="none" aria-hidden="true">
        <text x="0" y="0">
          MOHAMMED
        </text>
      </svg>
      <svg className="last" viewBox="78 -1760 3934 1760" preserveAspectRatio="none" aria-hidden="true">
        <text x="0" y="0">
          FAKIR
        </text>
      </svg>
    </h1>
  )
}

function Autograph() {
  return (
    <svg className="underline" viewBox="0 0 620 80" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M15 56C-61 37 282 -5 315 12C358 35 204 89 161 67C123 47 436 19 609 61"
        fill="none"
        stroke="currentColor"
        strokeWidth="5.6"
        strokeLinecap="round"
        pathLength="1"
      />
    </svg>
  )
}
function Sketches() {
  return (
    <>
      <svg className="speed" viewBox="0 0 125 120" fill="currentColor" aria-hidden="true">
        <path d="M0 119L48 39 3 119ZM9 118L93 4 14 117ZM23 117L119 11 27 116ZM31 118L115 38 35 117Z" />
      </svg>
      <svg className="jot" viewBox="0 0 94 47" aria-hidden="true">
        <path
          d="M3 44Q18 23 42 11L23 37Q57 7 80 3L59 28Q80 11 91 13L87 21"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      <svg className="speed below" viewBox="0 0 66 90" fill="currentColor" aria-hidden="true">
        <path d="M4 49L50 11 7 54ZM8 62L57 12 11 66ZM0 88L64 13 3 90Z" />
      </svg>
    </>
  )
}

function Portrait({ meter }: { meter: React.MutableRefObject<AnalyserNode | null> }) {
  const [playing, toggle] = useState(false)
  const [fault, setFault] = useState(false)
  const stop = useRef<ReturnType<typeof playLoop>>()
  const start = useRef<{ x: number; y: number }>()
  const portrait = useRef<HTMLDivElement>(null)
  function change() {
    if (stop.current) {
      stop.current()
      stop.current = undefined
      toggle(false)
    } else {
      try {
        stop.current = playLoop(meter)
        toggle(true)
        setFault(false)
      } catch {
        setFault(true)
      }
    }
  }
  useEffect(() => {
    const pause = () => {
      if (document.hidden && stop.current) {
        stop.current()
        stop.current = undefined
        toggle(false)
      }
    }
    document.addEventListener('visibilitychange', pause)
    return () => {
      document.removeEventListener('visibilitychange', pause)
      stop.current?.()
    }
  }, [])
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!start.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - start.current.x,
      dy = e.clientY - start.current.y
    const pull = portrait.current!
    pull.style.translate = 34 * Math.tanh(dx / 75) + 'px ' + 32 * Math.tanh(dy / 75) + 'px'
    pull.style.setProperty('--lean', 9 * Math.tanh(dy / 68) + 'deg')
  }
  return (
    <div className={'portrait' + (playing ? ' playing' : '')} ref={portrait}>
      <img
        src="/mohammed.webp"
        alt="Mohammed Fakir sculpted in marble with orange headphones"
        draggable={false}
      />
      <button
        className="ear"
        title={playing ? 'Pause music' : 'Play music'}
        aria-label="Play music"
        aria-pressed={playing}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = { x: e.clientX, y: e.clientY }
          portrait.current?.classList.add('pulling')
        }}
        onPointerMove={move}
        onLostPointerCapture={() => {
          start.current = undefined
          const el = portrait.current!
          el.classList.remove('pulling')
          el.style.removeProperty('--lean')
          el.style.translate = '0 0'
        }}
        onPointerUp={(e) => {
          // Some browsers suppress clicks after the pointer travels outside the earcup.
          if (start.current && e.currentTarget.hasPointerCapture(e.pointerId)) change()
        }}
        onClick={(e) => {
          if (e.detail === 0) change() // Keyboard and assistive technology
        }}
      >
        <span className="equalizer" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>
      <span className="hint" aria-hidden="true">
        {fault ? 'No audio' : playing ? 'pause' : 'pull me'}
        <svg
          viewBox="0 0 100 55"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        >
          <path d="M96 4Q97 22 63 25T6 49m3-13L4 51l14-1" />
        </svg>
      </span>
    </div>
  )
}
export function Canvas({ scene }: { scene: number }) {
  const meter = useRef<AnalyserNode | null>(null)
  const board = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const field = board.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    function follow(e: globalThis.PointerEvent) {
      if (e.pointerType !== 'mouse' || reduced.matches) return
      const x = e.clientX / innerWidth - 0.5,
        y = e.clientY / innerHeight - 0.5
      field.style.setProperty('--dx', x * 2 + 'px')
      field.style.setProperty('--dy', y * 2 + 'px')
    }
    window.addEventListener('pointermove', follow, { passive: true })
    return () => window.removeEventListener('pointermove', follow)
  }, [])
  return (
    <div className="collage" data-scene={scene} ref={board}>
      <Orbit meter={meter} scene={scene} />
      <div className="metal" aria-hidden="true" />
      <Lettering />
      <div className="woven" aria-hidden="true">
        <div className="metal" />
      </div>
      <div className="sweep" aria-hidden="true">
        <div className="metal" />
      </div>
      <Autograph />
      <div className="drop high" />
      <div className="drop low" />
      <Sketches />
      <Portrait meter={meter} />
    </div>
  )
}
