import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowUpRight, RotateCcw, Undo2 } from 'lucide-react'
import credentials from './credentials.json'
import './certifications.css'

type Credential = (typeof credentials)[number]

// atlas.json: [left, top, width, height] in source pixels of each sheet.
const SHEETS = {
  cards: { href: '/certs/cards.webp', w: 1536, h: 1024 },
  hardware: { href: '/certs/hardware.webp', w: 1254, h: 1254 },
}
const ATLAS = {
  cards: {
    '01': [43, 18, 455, 477],
    '02': [541, 18, 455, 477],
    '03': [1038, 18, 455, 477],
    '04': [43, 523, 455, 477],
    '05': [541, 523, 455, 477],
    reverse: [1038, 523, 455, 477],
  },
  hardware: {
    back: [14, 87, 602, 408],
    pocket: [632, 253, 617, 206],
    clip: [24, 696, 582, 503],
    seal: [659, 661, 554, 545],
  },
} as const

// Stagger five tabs in the width of the four-card reference.
const CARD_W = 510
const SLOTS = credentials.map((_, i) => ({
  left: 91 + i * 82,
  top: 101 + i * 17,
  rot: -9 + i * 3,
}))
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// One sprite: its own SVG viewport over the whole sheet, so every piece moves on its own.
export function Sprite<S extends keyof typeof ATLAS>({
  sheet,
  name,
  className,
  children,
}: {
  sheet: S
  name: keyof (typeof ATLAS)[S]
  className?: string
  children?: React.ReactNode
}) {
  const [l, t, w, h] = ATLAS[sheet][name] as unknown as number[]
  const s = SHEETS[sheet]
  return (
    <svg className={className} viewBox={`${l} ${t} ${w} ${h}`} overflow="hidden" aria-hidden="true">
      <image href={s.href} x="0" y="0" width={s.w} height={s.h} />
      {children}
    </svg>
  )
}

// The foil seal, with a narrow rainbow band that tilts with --shine (0–1).
function Seal() {
  const id = useId().replace(/:/g, '')
  const [l, t, w, h] = ATLAS.hardware.seal
  return (
    <Sprite sheet="hardware" name="seal" className="crSeal">
      <defs>
        <mask id={'m' + id} style={{ maskType: 'alpha' }}>
          <image href={SHEETS.hardware.href} x="0" y="0" width={SHEETS.hardware.w} height={SHEETS.hardware.h} />
        </mask>
        <linearGradient id={'g' + id} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.3" stopColor="#ff5aa8" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#ffe85a" stopOpacity="0.8" />
          <stop offset="0.6" stopColor="#5affd2" stopOpacity="0.6" />
          <stop offset="0.75" stopColor="#6a7cff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g mask={`url(#m${id})`}>
        <rect
          className="crShine"
          x={l - w * 0.2}
          y={t - h * 0.3}
          width={w * 0.4}
          height={h * 1.6}
          fill={`url(#g${id})`}
          style={{ transformOrigin: `${l + w / 2}px ${t + h / 2}px` }}
        />
      </g>
    </Sprite>
  )
}

// Issuer marks are rendered from the corresponding PDFs. All lettering on
// the certificate itself stays live and the official record opens separately.
const designs = {
  '01': { brand: 'ibm', label: 'IBM', line: 'Course certificate', subject: ['Data Analytics', 'Foundations'] },
  '02': { brand: 'ibm', label: 'IBM', line: 'Course certificate', subject: ['What is', 'Data Science?'] },
  '03': { brand: 'redhat', label: 'Red Hat', line: 'Certificate of attendance', subject: ['OpenShift', 'Applications'] },
  '04': { brand: 'redhat', label: 'Red Hat', line: 'Certificate of attendance', subject: ['Containers &', 'Kubernetes'] },
  '05': { brand: 'honoris', label: 'Honoris', line: 'Programme certificate', subject: ['21st Century', 'Skills'] },
}
const designFor = (c: Credential) => designs[c.tab as keyof typeof designs]

function Issuer({ c }: { c: Credential }) {
  return <img className="crIssuer" src={`/certs/${designFor(c).brand}.png`} alt={designFor(c).label} draggable={false} />
}

function CardFace({ c, seal }: { c: Credential; seal: boolean }) {
  const { subject } = designFor(c)
  return (
    <>
      <Sprite sheet="cards" name={c.tab as '01'} className="crSheet" />
      <span className="crTabNo">{c.tab}</span>
      {seal && <>
        <Issuer c={c} />
        <strong className="crTitle">{subject[0]}<br />{subject[1]}</strong>
        <Seal />
      </>}
    </>
  )
}

function Certificate({ c }: { c: Credential }) {
  const { brand, line } = designFor(c)
  return (
    <>
      <div className="crBorder" />
      {brand === 'ibm' && <svg className="crWaves" viewBox="0 0 800 180" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 25 }, (_, i) => (
          <path key={i} d={`M-5 ${28 + i*7} C270 ${-36 + i*10} 396 ${263 - i*8} 805 ${18 + i*8}`} />
        ))}
      </svg>}
      {brand === 'honoris' && <svg className="crMesh" viewBox="0 0 800 180" aria-hidden="true">
        <path d="M0 30L112 0 205 112 336 40 460 120 542 50 655 86 800 0 731 172 655 86 542 175 460 120 364 180 336 40 220 180 205 112 70 135 112 0 M0 30L70 135 0 170M800 0L790 139 655 86 676 10 542 50 731 172M0 30L205 112 364 180 542 50 542 175" />
        <circle cx="70" cy="135" r="9" /><circle cx="655" cy="86" r="12" /><circle cx="336" cy="40" r="5" />
      </svg>}
      <Issuer c={c} />
      <span className="crAward">{line}</span>
      <div className="crRecipient">
        <span>{brand === 'redhat' ? 'Attended by' : 'Awarded to'}</span>
        <strong>Mohammed Fakir</strong>
      </div>
      <strong className="crCourse">{c.title}</strong>
      <span className="crIssued">{c.date}</span>
      <Seal />
      {brand === 'ibm' && <span className="crPlatform">coursera</span>}
    </>
  )
}

export function Certifications() {
  const [sel, setSel] = useState(0) // The selected card occupies the front slot so all other tabs stay visible.
  const slotIndex = (i: number) => (i - sel + credentials.length) % credentials.length
  const [sinking, setSinking] = useState<number>()
  const [rising, setRising] = useState<number>()
  const [reading, setReading] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [grabbed, setGrabbed] = useState(false)
  const art = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const readCard = useRef<HTMLDivElement>(null)
  const flipButton = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const from = useRef<DOMRect>()
  const fromScroll = useRef(0)
  const timer = useRef<number>()
  const drag = useRef({ id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: 0, hist: [] as [number, number, number][], frame: 0 })
  const c = credentials[sel]

  // Selecting: the old card slides down into the folder, then the new one comes forward.
  function choose(i: number) {
    if (i === sel || sinking !== undefined) return
    clearTimeout(timer.current)
    if (still()) return setSel(i)
    setSinking(sel)
    timer.current = window.setTimeout(() => {
      setSinking(undefined)
      setSel(i)
      setRising(i)
      timer.current = window.setTimeout(() => setRising(undefined), 420)
    }, 190)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  // Reading position. The reading card grows out of the folder card (FLIP).
  function open(trigger: HTMLElement | null) {
    opener.current = trigger
    from.current = cards.current[sel]?.getBoundingClientRect()
    fromScroll.current = scrollY
    setFlipped(false)
    setReading(true)
  }
  useLayoutEffect(() => {
    if (!reading) return
    // On phones the reading card sits at the top of the section: bring it into view.
    readCard.current?.closest('section')?.scrollIntoView({ block: 'start', behavior: 'instant' })
    flipButton.current?.focus({ preventScroll: true })
    const el = readCard.current,
      f = from.current
    if (!el || !f || still()) return
    const t = el.getBoundingClientRect()
    const s = cardPx() / t.width
    const top = f.top - (scrollY - fromScroll.current) // In case the page scrolled to the reading card
    el.animate(
      [
        {
          transform: `translate(${f.left + f.width / 2 - (t.left + t.width / 2)}px, ${top + f.height / 2 - (t.top + t.height / 2)}px) rotate(${SLOTS[0].rot}deg) scale(${s})`,
        },
        { transform: 'none' },
      ],
      { duration: 520, easing: 'cubic-bezier(.2,.9,.25,1.08)' },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading])
  // Focus goes back once the folder card is visible again.
  const restore = useRef(false)
  useEffect(() => {
    if (reading || !restore.current) return
    restore.current = false
    opener.current?.focus() // Scrolls back to it on phones, where the reading view is tall
  }, [reading])
  function cardPx() {
    return ((art.current?.offsetWidth ?? 1000) * CARD_W) / 1000
  }
  function close() {
    const done = () => {
      setReading(false)
      setFlipped(false)
      resetDrag()
      restore.current = true
    }
    const el = readCard.current,
      card = cards.current[sel]
    if (!el || !card || still()) return done()
    // Measure the card back in its slot, without its drag offset.
    card.style.transition = 'none'
    setVars(0, 0)
    const t = el.getBoundingClientRect()
    const f = card.getBoundingClientRect()
    requestAnimationFrame(() => (card.style.transition = ''))
    const s = cardPx() / t.width
    el.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${f.left + f.width / 2 - (t.left + t.width / 2)}px, ${f.top + f.height / 2 - (t.top + t.height / 2)}px) rotate(${SLOTS[0].rot}deg) scale(${s})`,
        },
      ],
      { duration: 380, easing: 'cubic-bezier(.5,0,.3,1)' },
    ).onfinish = done
  }

  // Pulling a card: the top follows the grab point; the lower edge trails it by 60 ms.
  function setVars(dx: number, dy: number, skew = 0, sy = 1) {
    const el = cards.current[sel]
    if (!el) return
    const h = cardPx() * (477 / 455)
    const lift = Math.max(0, -dy)
    el.style.setProperty('--dx', dx + 'px')
    el.style.setProperty('--dy', dy + 'px')
    el.style.setProperty('--skew', skew + 'deg')
    el.style.setProperty('--sy', String(sy))
    el.style.setProperty('--lift', String(Math.min(1, lift / h)))
  }
  function resetDrag() {
    setGrabbed(false)
    setVars(0, 0)
  }
  const handle = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      const d = drag.current
      Object.assign(d, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: 0, hist: [[performance.now(), 0, 0]] })
      setGrabbed(true)
      if (still()) return
      const tick = () => {
        const now = performance.now()
        const lagged = d.hist.find(([t]) => t >= now - 60) ?? d.hist[d.hist.length - 1]
        d.hist = d.hist.filter(([t]) => t >= now - 200)
        const h = cardPx() * (477 / 455)
        const skew = Math.max(-7, Math.min(7, (((lagged[1] - d.dx) / h) * 180) / Math.PI))
        const sy = 1 + Math.max(-0.05, Math.min(0.05, (lagged[2] - d.dy) / h))
        setVars(d.dx, d.dy, skew, sy)
        d.frame = requestAnimationFrame(tick)
      }
      d.frame = requestAnimationFrame(tick)
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current
      if (e.pointerId !== d.id || !e.currentTarget.hasPointerCapture(e.pointerId)) return
      d.dx = e.clientX - d.x
      d.dy = e.clientY - d.y
      d.moved = Math.max(d.moved, Math.hypot(d.dx, d.dy))
      d.hist.push([performance.now(), d.dx, d.dy])
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current
      if (e.pointerId !== d.id) return
      cancelAnimationFrame(d.frame)
      d.id = -1
      const h = cardPx() * (477 / 455)
      // Past a quarter of the card height, or a tap: lift into reading position.
      if (d.moved < 6 || -d.dy > h * 0.25) {
        setVars(d.dx, d.dy)
        open(e.currentTarget)
        setGrabbed(false)
      } else resetDrag() // Spring back
    },
    onPointerCancel() {
      cancelAnimationFrame(drag.current.frame)
      drag.current.id = -1
      resetDrag()
    },
    onClick(e: React.MouseEvent<HTMLButtonElement>) {
      // Keyboard Enter/Space arrive as clicks with no pointer drag.
      if (e.detail === 0) open(e.currentTarget)
    },
  }

  function indexKey(e: KeyboardEvent<HTMLOListElement>) {
    const n = credentials.length
    const next = { ArrowDown: sel + 1, ArrowUp: sel - 1, Home: 0, End: n - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const i = Math.min(n - 1, Math.max(0, next))
    choose(i)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[i]?.focus()
  }

  function shine(e: PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--shine', ((e.clientX - r.left) / r.width).toFixed(3))
  }

  const verify = (cred: Credential) =>
    cred.verification && (
      <a className="pill blue" href={cred.verification} target="_blank" rel="noopener noreferrer">
        Verify credential <ArrowUpRight aria-hidden="true" />
        <span className="srOnly"> (opens in a new tab)</span>
      </a>
    )

  return (
    <section
      id="certifications"
      className={'certs' + (reading ? ' isReading' : '')}
      aria-labelledby="certsTitle"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && reading) {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
    >
      <h2 id="certsTitle" aria-label="Certifications">
        <svg viewBox="0 -1760 12600 1760" preserveAspectRatio="none" aria-hidden="true">
          <text x="0" y="0" textLength="12600" lengthAdjust="spacingAndGlyphs">
            CERTIFICATIONS
          </text>
        </svg>
      </h2>
      <div className="crMarks" aria-hidden="true">
        <svg className="crBrush" viewBox="0 0 1060 60" preserveAspectRatio="none">
          <path pathLength={1} d="M40 52C-60 30 330 12 690 10S1060 22 1040 30" />
          <path pathLength={1} d="M150 42C420 34 760 30 1050 34" />
        </svg>
        <svg className="crStar" viewBox="0 0 110 130" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round">
          <path d="M66 6C64 40 70 52 104 60 74 66 66 78 54 124 52 86 42 72 6 70 40 60 56 46 66 6Z" />
        </svg>
        <p className="crCount">(05)</p>
        <svg className="crCross" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="20" cy="20" r="11" />
          <path d="M20 0v40M0 20h40" />
        </svg>
        <i className="corner tr" />
      </div>

      <div className="crArt" ref={art} onPointerMove={shine} style={{ '--card-width': CARD_W / 10 + '%' } as CSSProperties}>
        <div className="crLining"><Sprite sheet="hardware" name="back" className="crBack" /></div>
        <div className="crStack">
        {credentials.map((cred, i) => {
          const s = SLOTS[slotIndex(i)]
          const front = i === sel
          return (
            <div
              key={cred.tab}
              data-brand={designFor(cred).brand}
              data-tab={cred.tab}
              ref={(el) => {
                cards.current[i] = el
              }}
              className={
                'crCard' +
                (front ? ' front' : '') +
                (sinking === i ? ' sinking' : '') +
                (rising === i ? ' rising' : '') +
                (front && grabbed ? ' grabbed' : '') +
                (front && reading ? ' crOut' : '')
              }
              style={
                {
                  left: s.left / 10 + '%',
                  top: s.top / 10 + 'cqw',
                  '--rot': s.rot + 'deg',
                  zIndex: front ? 20 : 10 - slotIndex(i),
                } as CSSProperties
              }
              onClick={front ? undefined : () => choose(i)}
            >
              <CardFace c={cred} seal={front} />
              {front ? (
                <button className="crHandle" aria-label={`Pull out ${cred.title}`} {...handle} />
              ) : (
                <button className="crTabHit" aria-label={`Select ${cred.short}`} />
              )}
            </div>
          )
        })}
        </div>
        <div
          className={'crClipSlot' + (grabbed || reading ? ' open' : '')}
          style={{ left: SLOTS[0].left / 10 + '%', top: SLOTS[0].top / 10 + 'cqw', '--rot': SLOTS[0].rot + 'deg' } as CSSProperties}
          aria-hidden="true"
        >
          <Sprite sheet="hardware" name="clip" className="crClip" />
        </div>
        <Sprite sheet="hardware" name="pocket" className="crPocket" />
        <p className="crPull" aria-hidden="true">
          pull me
          <svg viewBox="0 0 60 50" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 4Q2 34 50 38m-12-11 12 11-14 8" />
          </svg>
        </p>
        <svg className="crTicks" viewBox="0 0 60 50" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" aria-hidden="true">
          <path d="M8 44 12 20M24 44 40 14M34 48 56 36" />
        </svg>
      </div>

      <div className="crSide">
        <p className="crLabel" id="crIndexLabel">
          Credential index
        </p>
        <ol className="crIndex" aria-labelledby="crIndexLabel" onKeyDown={indexKey}>
          {credentials.map((cred, i) => (
            <li key={cred.tab}>
              <button
                aria-current={i === sel ? 'true' : undefined}
                tabIndex={i === sel ? 0 : -1}
                aria-label={`${cred.tab}: ${cred.title}, ${cred.issuer}, ${cred.kind}`}
                onClick={() => choose(i)}
              >
                <span className="crNo">{cred.tab}</span>
                <span className="crRowText">
                  <b>
                    {cred.short}
                    {i === sel && (
                      <svg className="crMark" viewBox="0 0 220 16" preserveAspectRatio="none" aria-hidden="true">
                        <path pathLength={1} d="M4 12C60 6 150 4 216 6M30 14C90 10 160 9 200 10" />
                      </svg>
                    )}
                  </b>
                  <span>
                    {designFor(cred).label}{designFor(cred).brand === 'redhat' && ' · ' + cred.title.match(/DO\d+/)?.[0]}
                  </span>
                </span>
                <ArrowUpRight className="crArrow" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <div className="crActions">
          <button className="pill blue" onClick={(e) => open(e.currentTarget)}>
            Explore credential <ArrowUpRight />
          </button>
        </div>
      </div>

      {reading && (
        <div className="crStage" role="dialog" aria-label={`${c.title}, ${flipped ? 'course topics' : 'front'}`}>
          <div className="crReadWrap" onPointerMove={shine} onFocus={(e) => e.currentTarget.style.setProperty('--shine', '0.5')}>
            <div className={'crRead' + (flipped ? ' flipped' : '')} data-brand={designFor(c).brand} data-tab={c.tab} ref={readCard}>
              <div className="crFace crFront" aria-hidden={flipped}>
                <Certificate c={c} />
              </div>
              <div className="crFace crBackFace" aria-hidden={!flipped}>
                <Issuer c={c} />
                <p className="crTopicsTitle">Course topics</p>
                <p className="crTopicsFor">{c.short}</p>
                <ul className={'crTopics' + (c.topics.length > 5 ? ' two' : '')}>
                  {c.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <div className="crReadInfo">
            <p className="crReadMeta">
              {c.tab} / {String(credentials.length).padStart(2, '0')}
            </p>
            <h3>{c.title}</h3>
            <dl>
              <div>
                <dt>Issuer</dt>
                <dd>{c.issuer}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{c.kind}</dd>
              </div>
              <div>
                <dt>{c.date.includes('cohort') ? 'Cohort' : 'Date'}</dt>
                <dd>{c.date}</dd>
              </div>
            </dl>
            {flipped && <p className="crNote">Topics summarize the subject matter, not assessed proficiency.</p>}
            <div className="crReadActions">
              <button className="pill outline" ref={flipButton} onClick={() => {
                setFlipped(!flipped)
                readCard.current?.parentElement?.scrollIntoView({ block: 'nearest', behavior: still() ? 'instant' : 'smooth' })
              }}>
                <RotateCcw aria-hidden="true" /> {flipped ? 'Show front' : 'Flip to course topics'}
              </button>
              {verify(c)}
              <button className="crReturn" onClick={close}>
                <Undo2 aria-hidden="true" /> Return to folder
              </button>
            </div>
            <p className="crNote">Portfolio artwork · {c.verification ? 'Use the verification link for the official record.' : 'Attendance certificate issued by Red Hat.'}</p>
          </div>
        </div>
      )}
      <p className="srOnly" aria-live="polite">
        {reading ? `${c.title}: ${flipped ? 'course topics' : 'front'}.` : `${c.tab} of 05: ${c.title}.`}
      </p>
    </section>
  )
}
