import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowUpRight, Pause, Play, Plus, Volume2, VolumeX, X } from 'lucide-react'
import roles from './roles.json'
import { useSound } from './sound'
import './experience.css'

type Role = (typeof roles)[number]

// Paths from frames.svg, in film.png pixels (1510 × 1041).
const FRAMES: Record<string, string> = {
  software: 'M275 677 Q381 635 983 720 L934 890 Q705 1012 219 851 Z',
  'full-stack': 'M729 485 Q1035 420 1264 433 L1234 608 Q1107 719 699 634 Z',
  data: 'M721 225 Q1005 105 1268 165 L1256 381 Q1005 390 695 436 Z',
}
// Each frame's box for its keyboard button, as percentages of the film.
const BOXES: Record<string, [number, number, number, number]> = {
  software: [219, 635, 764, 377],
  'full-stack': [699, 420, 565, 299],
  data: [695, 105, 573, 331],
}
const STILLS = ['0%', '50%', '100%'] // stills.png bands, in chronological order
const STEP = 120 // degrees of reel per role
const ROLE_MS = 6000
const LAST = roles.length - 1
const wrap = (i: number) => (i + roles.length) % roles.length
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const pad = (n: number) => String(n).padStart(2, '0')

// Projector sounds: nothing loads until sound is switched on.
function useReelAudio(on: boolean) {
  const ctx = useRef<AudioContext>()
  const buffers = useRef<{ click?: AudioBuffer; loop?: AudioBuffer }>({})
  const loop = useRef<{ src: AudioBufferSourceNode; gain: GainNode }>()
  const lastClick = useRef(0)
  const want = useRef(false)
  function ready() {
    if (!ctx.current) {
      try {
        ctx.current = new AudioContext()
      } catch {
        return undefined
      }
      const c = ctx.current
      const load = (name: 'click' | 'loop', file: string) =>
        fetch(file)
          .then((r) => r.arrayBuffer())
          .then((b) => c.decodeAudioData(b))
          .then((buf) => {
            buffers.current[name] = buf
            if (name === 'loop' && want.current) startLoop()
          })
          .catch(() => {})
      load('click', '/experience/frame-click.wav')
      load('loop', '/experience/projector-loop.wav')
    }
    ctx.current.resume().catch(() => {}) // Blocked audio stays silent.
    return ctx.current
  }
  function click() {
    if (!on) return
    const c = ready()
    const now = performance.now()
    if (!c || !buffers.current.click || now - lastClick.current < 260) return
    lastClick.current = now
    const src = c.createBufferSource()
    const gain = c.createGain()
    gain.gain.value = 0.22
    src.buffer = buffers.current.click
    src.connect(gain).connect(c.destination)
    src.start()
  }
  function startLoop() {
    const c = ctx.current
    if (!c || !buffers.current.loop || loop.current) return
    const src = c.createBufferSource()
    const gain = c.createGain()
    src.buffer = buffers.current.loop
    src.loop = true
    gain.gain.setValueAtTime(0, c.currentTime)
    gain.gain.linearRampToValueAtTime(0.16, c.currentTime + 0.8)
    src.connect(gain).connect(c.destination)
    src.start()
    loop.current = { src, gain }
  }
  function stopLoop() {
    const c = ctx.current,
      l = loop.current
    loop.current = undefined
    if (!c || !l) return
    l.gain.gain.cancelScheduledValues(c.currentTime)
    l.gain.gain.setValueAtTime(l.gain.gain.value, c.currentTime)
    l.gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.45)
    l.src.stop(c.currentTime + 0.5)
  }
  function projector(running: boolean) {
    want.current = running && on
    if (want.current && ready()) startLoop()
    else stopLoop()
  }
  useEffect(() => () => void ctx.current?.close(), [])
  return { click, projector, ready }
}

export function Experience() {
  const [idx, setIdx] = useState(LAST) // Start paused on 03 / 03
  const [playing, setPlaying] = useState(false)
  const [angle, setAngle] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [fx, setFx] = useState(0)
  const [detail, setDetail] = useState(false)
  const [focusFrame, setFocusFrame] = useState<string>()
  const [sound, setSound] = useSound()
  const audio = useReelAudio(sound)
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLDivElement>(null)
  const progress = useRef(0)
  const opener = useRef<HTMLElement | null>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const reelDrag = useRef({ last: 0, acc: 0, steps: 0, moved: 0, base: 0, idx: 0 })
  const role: Role = roles[idx]

  function head(value: number) {
    track.current?.style.setProperty('--head', String(value))
  }
  // Wind, tug the strip and settle as the next title arrives.
  function cue(next: number, turn: number) {
    setAngle((a) => a + turn * STEP)
    setFx((n) => n + 1)
    audio.click()
    if (still()) return
    film.current?.animate(
      [{ translate: '0 0' }, { translate: '-0.6% 0.5%', offset: 0.35 }, { translate: '0.2% -0.1%', offset: 0.7 }, { translate: '0 0' }],
      { duration: 520, easing: 'ease-out' },
    )
    if (roles[next].id === 'data')
      art.current?.animate([{ scale: 1 }, { scale: 1.035, offset: 0.45 }, { scale: 1 }], { duration: 700, easing: 'ease-in-out' })
  }
  function choose(next: number, manual = true, turn = next - idx) {
    if (manual) setPlaying(false)
    progress.current = 0
    head(next / roles.length)
    if (next === idx) return
    setIdx(next)
    cue(next, turn)
  }

  // A citation must open the cited role even if the visitor was playing a different chapter.
  useEffect(() => {
    function selectChapter(event?: Event) {
      const destination = event instanceof CustomEvent ? event.detail : window.location.hash
      const next = roles.findIndex(r => destination === '#experience/' + r.id)
      if (next < 0) return
      setDetail(false)
      setPlaying(false)
      progress.current = 0
      head(next / roles.length)
      setIdx(next)
      setAngle(next * STEP)
    }
    selectChapter()
    window.addEventListener('hashchange', selectChapter)
    window.addEventListener('experiencechange', selectChapter)
    return () => {
      window.removeEventListener('hashchange', selectChapter)
      window.removeEventListener('experiencechange', selectChapter)
    }
  }, [])

  // Playback: six seconds a role, from 2024 when starting at the end, stopping after 2026.
  function togglePlay() {
    if (playing) return setPlaying(false)
    audio.ready()
    if (idx === LAST) choose(0, false, 1)
    progress.current = 0
    setPlaying(true)
  }
  useEffect(() => {
    audio.projector(playing)
    if (!playing) return
    let frame = 0,
      last = performance.now()
    const tick = (t: number) => {
      progress.current += (t - last) / ROLE_MS
      last = t
      if (progress.current >= 1) {
        if (idx === LAST) {
          progress.current = 1
          head(1)
          setPlaying(false)
          return
        }
        choose(idx + 1, false, 1)
        return
      }
      head((idx + progress.current) / roles.length)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, idx, sound])

  // Pause on a hidden tab or when the section leaves the screen.
  useEffect(() => {
    const hide = () => document.hidden && setPlaying(false)
    document.addEventListener('visibilitychange', hide)
    const view = new IntersectionObserver(([e]) => e.intersectionRatio < 0.35 && setPlaying(false), {
      threshold: [0, 0.35],
    })
    view.observe(section.current!)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      view.disconnect()
    }
  }, [])
  useEffect(() => head(idx / roles.length), [])

  // Reel: drag around the hub, 120° a role, tap to advance.
  function hubAngle(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height * 0.492), e.clientX - (r.left + r.width * 0.493)) * 180) / Math.PI
  }
  const reel = {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      setPlaying(false)
      reelDrag.current = { last: hubAngle(e), acc: 0, steps: 0, moved: 0, base: angle, idx }
      setSpinning(true)
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const d = reelDrag.current
      const a = hubAngle(e)
      const delta = ((a - d.last + 540) % 360) - 180 // Across the ±180° seam
      d.last = a
      d.acc += delta
      d.moved += Math.abs(delta)
      if (still()) return
      setAngle(d.base + d.acc)
      while (d.acc - d.steps * STEP >= STEP) step(d, 1)
      while (d.acc - d.steps * STEP <= -STEP) step(d, -1)
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const d = reelDrag.current
      setSpinning(false)
      if (d.moved < 8) {
        // A tap advances once; a drag never also counts as a tap.
        choose(wrap(idx + 1), true, 1)
        return
      }
      if (still()) {
        const n = Math.trunc(d.acc / STEP)
        if (n) choose(wrap(d.idx + n), true, n)
        return
      }
      setAngle(d.base + d.steps * STEP) // Snap
      audio.click()
    },
    onLostPointerCapture() {
      setSpinning(false)
    },
  }
  function step(d: typeof reelDrag.current, dir: number) {
    d.steps += dir
    const next = wrap(d.idx + d.steps)
    progress.current = 0
    head(next / roles.length)
    setIdx(next)
    setFx((n) => n + 1)
    audio.click()
  }

  // Timeline: tap a year, drag the playhead, or use the arrow keys.
  function fromTrack(clientX: number) {
    const r = track.current!.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    return { f, i: Math.min(LAST, Math.floor(f * roles.length)) }
  }
  const playhead = {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      setPlaying(false)
      track.current!.classList.add('scrubbing')
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const { f, i } = fromTrack(e.clientX)
      head(f)
      if (i !== idx) {
        setIdx(i)
        cue(i, i - idx)
      }
    },
    onLostPointerCapture() {
      track.current?.classList.remove('scrubbing')
      progress.current = 0
      head(idx / roles.length)
    },
  }
  function timelineKey(e: KeyboardEvent<HTMLElement>) {
    const next = { ArrowLeft: idx - 1, ArrowRight: idx + 1, ArrowUp: idx + 1, ArrowDown: idx - 1, Home: 0, End: LAST }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const i = Math.min(LAST, Math.max(0, next))
    choose(i)
    const tab = e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[i]
    if (tab) tab.focus()
  }

  // Inline details, opened from a frame, the action or the Details control.
  function openDetail(from: HTMLElement | null, i = idx) {
    opener.current = from
    if (i !== idx) choose(i)
    else setPlaying(false)
    setDetail(true)
  }
  function closeDetail() {
    setDetail(false)
    requestAnimationFrame(() => opener.current?.focus())
  }
  useEffect(() => {
    if (detail) closeButton.current?.focus()
  }, [detail])

  const titleSize = Math.min(76, 540 / (role.title.length * 0.53))
  const proofSize = (v: string) => Math.min(100, 215 / (v.length * 0.45))
  return (
    <section
      id="experience"
      ref={section}
      className="experience"
      aria-labelledby="experienceTitle"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && detail) {
          e.preventDefault()
          closeDetail()
        }
      }}
    >
      <h2 id="experienceTitle" aria-label="Experience">
        <svg viewBox="78 -1760 9000 1760" preserveAspectRatio="none" aria-hidden="true">
          <text x="0" y="0">
            EXPERIENCE
          </text>
        </svg>
      </h2>
      <div className="exMarks" aria-hidden="true">
        <svg className="exBrush" viewBox="0 0 640 50" preserveAspectRatio="none">
          <path pathLength={1} d="M6 42C170 24 420 12 634 16" />
          <path pathLength={1} d="M120 46C300 32 470 30 600 34" />
        </svg>
        <svg className="exBurst" viewBox="0 0 140 150" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
          <path d="M70 4 76 62M70 4 64 64M136 70 78 72M134 76 80 76M66 146 68 84M72 144 70 86M4 78 58 76M6 72 60 74M118 20 80 64M114 16 78 62M22 128 62 84M26 132 64 88M120 128 80 86M22 22 62 66" />
        </svg>
        <svg className="exCross" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="20" cy="20" r="11" />
          <path d="M20 0v40M0 20h40" />
        </svg>
        <i className="corner tr" />
      </div>

      <div className="reelArt" ref={art}>
        <div className="filmStrip" ref={film}>
          <img src="/experience/film.webp" alt="" draggable={false} />
          <svg className="frames" viewBox="0 0 1510 1041" aria-hidden="true">
            {roles.map((r, i) => (
              <g key={r.id}>
                <path
                  className="hit"
                  d={FRAMES[r.id]}
                  onClick={(e) => openDetail(e.currentTarget as unknown as HTMLElement, i)}
                />
                {i === idx && <path key={'on' + fx} className="ring" pathLength={1} d={FRAMES[r.id]} />}
                {focusFrame === r.id && <path className="focusRing" d={FRAMES[r.id]} />}
              </g>
            ))}
          </svg>
          {roles.map((r, i) => {
            const [x, y, w, h] = BOXES[r.id]
            return (
              <button
                key={r.id}
                className="frameButton"
                style={{ left: (x / 1510) * 100 + '%', top: (y / 1041) * 100 + '%', width: (w / 1510) * 100 + '%', height: (h / 1041) * 100 + '%' }}
                aria-label={`${r.title}, ${r.year}. Open details`}
                aria-current={i === idx ? 'true' : undefined}
                onFocus={() => setFocusFrame(r.id)}
                onBlur={() => setFocusFrame(undefined)}
                onClick={(e) => openDetail(e.currentTarget, i)}
              />
            )
          })}
        </div>
        <span className="reelShadow" aria-hidden="true" />
        <div className="reelTilt">
          <div
            className="reel"
            aria-hidden="true"
            {...reel}
          >
            <img
              className={spinning ? 'spinning' : ''}
              src="/experience/reel.webp"
              alt=""
              draggable={false}
              style={{ rotate: angle + 'deg' }}
            />
          </div>
        </div>
        <svg className="ticks" viewBox="0 0 60 50" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" aria-hidden="true">
          <path d="M8 30 2 8M24 28 26 4M38 34 56 20" />
        </svg>
        <p className="spinMe" aria-hidden="true">
          spin me
          <svg viewBox="0 0 70 60" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 4Q-2 34 58 44m-13-12 13 12-15 7" />
          </svg>
        </p>
      </div>

      <div className="roleCol">
        {detail ? (
          <div className="roleDetail" role="region" aria-label={`${role.title} details`}>
            <button className="closeDetail" ref={closeButton} onClick={closeDetail} aria-label="Close details">
              <X />
            </button>
            <p className="meta">
              {[role.dates, ...new Set([role.location, role.type])].join(' · ')}
            </p>
            <h3>
              {role.title}
              <span>.</span>
            </h3>
            <p className="company">
              <strong>{role.company}</strong>
            </p>
            <div
              className="stillWindow"
              role="img"
              aria-label={`Illustrative scene for ${role.title}, not a photograph of the workplace`}
              style={{ backgroundPositionY: STILLS[idx] }}
            />
            <p className="stillNote">Illustration</p>
            <ul>
              {role.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <p className="stack">
              {role.stack.map((s) => (
                <span key={s}>{s}</span>
              ))}
            </p>
            <div className="proof compact">
              {role.proof.map(([v, l]) => (
                <p key={l}>
                  <strong>{v}</strong>
                  <span>{l}</span>
                </p>
              ))}
            </div>
            {role.href && (
              <a className="pill blue" href={role.href}>
                {role.action} <ArrowUpRight />
              </a>
            )}
          </div>
        ) : (
          <div className={'roleText fx-' + role.id} key={idx + ':' + fx}>
            <span className="fx" aria-hidden="true" />
            <p className="meta">
              <span>
                {pad(idx + 1)} / {pad(roles.length)}
              </span>
              <span aria-hidden="true">•</span>
              <span>{role.dates}</span>
            </p>
            <h3 style={{ '--fit': titleSize } as CSSProperties}>
              {role.title}
              <span>.</span>
            </h3>
            <p className="company">
              <strong>{role.company}</strong> <span aria-hidden="true">·</span> {role.type}
            </p>
            <p className="summary">{role.summary}</p>
            <hr />
            <div className="proof">
              {role.proof.map(([v, l]) => (
                <p key={l}>
                  <strong style={{ '--fit': proofSize(v) } as CSSProperties}>{v}</strong>
                  <span>{l}</span>
                </p>
              ))}
            </div>
            <div className="roleActions">
              {role.href ? (
                <>
                  <a className="pill blue" href={role.href}>
                    {role.action} <ArrowUpRight />
                  </a>
                  <button className="details" onClick={(e) => openDetail(e.currentTarget)}>
                    <Plus aria-hidden="true" /> Details
                  </button>
                </>
              ) : (
                <button className="pill blue" onClick={(e) => openDetail(e.currentTarget)}>
                  {role.action} <Plus />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <button className="reelSound" aria-pressed={sound} onClick={() => setSound(!sound)}>
        {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
        {sound ? 'Sound on' : 'Sound off'}
      </button>
      <div className="timeline">
        <button className="play" onClick={togglePlay} aria-label={playing ? 'Pause the reel' : 'Play the reel'}>
          {playing ? <Pause /> : <Play />}
        </button>
        <div className="track" ref={track}>
          <div className="ruler" aria-hidden="true" />
          <div className="reelTabs" role="tablist" aria-label="Career chapters" onKeyDown={timelineKey}>
            {roles.map((r, i) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={i === idx}
                tabIndex={i === idx ? 0 : -1}
                aria-label={`${r.year}, ${r.title}, ${r.dates}`}
                onClick={() => choose(i)}
              >
                <b>{r.year}</b>
                <span>{r.title}</span>
              </button>
            ))}
          </div>
          <div
            className="playhead"
            role="slider"
            tabIndex={0}
            aria-label="Playhead"
            aria-valuemin={1}
            aria-valuemax={roles.length}
            aria-valuenow={idx + 1}
            aria-valuetext={`${role.year}, ${role.title}`}
            onKeyDown={timelineKey}
            {...playhead}
          >
            <i />
          </div>
        </div>
      </div>
      <p className="srOnly" aria-live="polite">
        {`${pad(idx + 1)} of ${pad(roles.length)}: ${role.title}, ${role.company}, ${role.dates}.`}
      </p>
    </section>
  )
}
