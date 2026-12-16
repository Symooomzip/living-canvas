import { useEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { ArrowDown, ArrowUp, ArrowUpRight, Check, Copy, Mail, RotateCcw, Send } from 'lucide-react'
import { email, github, linkedin } from './data'
import { MODE, SIMULATION, TIMEOUT, mailto, send, type Draft, type Outcome } from './contactTransport'
import './contact.css'

const WHATSAPP = 'https://wa.me/212660689500' // as in Sheet.tsx

// atlas.json: [x, y, width, height] in source pixels.
const SHEETS = {
  envelope: { href: '/letter/envelope.webp', w: 1254, h: 1254 },
  tokens: { href: '/letter/tokens.webp', w: 1024, h: 1536 },
  letter: { href: '/letter/letter.webp', w: 1448, h: 1086 },
}
const ATLAS = {
  back: ['envelope', 52, 78, 1150, 324],
  pocket: ['envelope', 51, 453, 1152, 409],
  flap: ['envelope', 52, 931, 1150, 295],
  plane: ['tokens', 15, 53, 998, 574],
  seal: ['tokens', 66, 642, 870, 887],
  paper: ['letter', 0, 0, 1448, 1086],
} as const

/** One clipped SVG viewport per part, the whole sheet placed at its origin at intrinsic size. */
export function Part({ name, className, fill }: { name: keyof typeof ATLAS; className?: string; fill?: boolean }) {
  const [sheet, x, y, w, h] = ATLAS[name]
  const s = SHEETS[sheet]
  return (
    <svg
      className={className}
      viewBox={`${x} ${y} ${w} ${h}`}
      overflow="hidden"
      preserveAspectRatio={fill ? 'none' : 'xMidYMid meet'}
      aria-hidden="true"
    >
      <image href={s.href} x="0" y="0" width={s.w} height={s.h} />
    </svg>
  )
}

const TRAIL = 'M8 83 C83 145 213 47 172 24 C137 3 91 94 177 101 C275 110 313 38 447 60'
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const EMPTY: Draft = { name: '', email: '', message: '' }
type Field = keyof Draft
type Errors = Partial<Record<Field, string>>
type Phase = 'idle' | 'sending' | 'folding' | 'flying' | 'done'
type Status = { tone: 'info' | 'error'; text: string; retry?: boolean }

function check(d: Draft): Errors {
  const e: Errors = {}
  if (!d.name.trim()) e.name = 'Add your name.'
  if (!d.email.trim()) e.email = 'Add your email.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = 'Check the email address.'
  if (!d.message.trim()) e.message = 'Write a short message.'
  return e
}

// The envelope's own face (pocket, closed flap and seal), repeated inside the folding corners.
function Face() {
  return (
    <>
      <Part name="back" className="ltBack" fill />
      <Part name="pocket" className="ltPocket" fill />
      <Part name="flap" className="ltFlap shut" fill />
      <Part name="seal" className="ltSeal" />
    </>
  )
}

export function Contact() {
  const [direct, setDirect] = useState(MODE !== 'mailto')
  useEffect(() => {
    if (MODE !== 'mailto') return
    const controller = new AbortController()
    fetch('/api/contact', { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(res => res.ok && res.headers.get('content-type')?.includes('application/json') ? res.json() : null)
      .then(data => { if (data?.ready === true) setDirect(true) })
      .catch(() => {}) // Static hosting keeps the email draft fallback.
    return () => controller.abort()
  }, [])
  const [draft, setDraft] = useState<Draft>(EMPTY) // Kept in memory through every attempt
  const [errors, setErrors] = useState<Errors>({})
  const [phase, setPhase] = useState<Phase>('idle')
  const [closed, setClosed] = useState(false)
  const [folding, setFolding] = useState(false)
  const [status, setStatus] = useState<Status>()
  const [result, setResult] = useState<'delivered' | 'accepted'>()
  const [copied, setCopied] = useState('')
  const busy = useRef(false)
  const section = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const env = useRef<HTMLDivElement>(null)
  const fold = useRef<HTMLDivElement>(null)
  const sealRef = useRef<HTMLDivElement>(null)
  const flyer = useRef<HTMLDivElement>(null)
  const trail = useRef<SVGSVGElement>(null)
  const statusBox = useRef<HTMLDivElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const anotherButton = useRef<HTMLButtonElement>(null)
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>>({})
  const letterAnim = useRef<Animation>()
  const year = new Date().getFullYear()

  function update(field: Field, value: string) {
    setDraft((d) => ({ ...d, [field]: value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(email)
      setCopied('Email copied.')
    } catch {
      setCopied('Couldn’t copy. Select the address instead.')
    }
    setTimeout(() => setCopied(''), 2600)
  }

  // 1 · Straighten the sheet, fold its lower half behind and slide it into the pocket.
  async function pack() {
    const L = paper.current!,
      E = env.current!
    if (still()) return L.classList.add('packed')
    const s = Math.min(1, (E.offsetWidth * 0.92) / L.offsetWidth)
    const dx = E.offsetLeft + E.offsetWidth / 2 - (L.offsetLeft + L.offsetWidth / 2)
    const dy = E.offsetTop + E.offsetHeight * 0.06 - L.offsetTop
    const tilt = getComputedStyle(L).getPropertyValue('--tilt').trim() || '0deg'
    letterAnim.current = L.animate(
      [
        { transform: `translate(0, 0) rotate(${tilt}) scale(1, 1)` },
        { transform: 'translate(0, 0) rotate(0deg) scale(1, 1)', offset: 0.3 },
        { transform: `translate(0, 0) rotate(0deg) scale(${s}, ${s * 0.5})`, offset: 0.62 },
        { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${s}, ${s * 0.5})` },
      ],
      { duration: 450, easing: 'ease-in-out', fill: 'forwards' },
    )
    await letterAnim.current.finished
  }
  // 2 · The flap swings down (it passes above the pocket edge-on, via CSS), then the wax is pressed.
  async function sealUp() {
    setClosed(true)
    if (still()) return paper.current?.classList.add('packed')
    await sleep(340)
    await sealRef.current?.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)' },
        { transform: 'translate(-50%, -50%) scale(1.14)', offset: 0.35 },
        { transform: 'translate(-50%, -50%) scale(0.93)', offset: 0.7 },
        { transform: 'translate(-50%, -50%) scale(1.02)', offset: 0.86 },
        { transform: 'translate(-50%, -50%) scale(1)' },
      ],
      { duration: 300, easing: 'ease-out' },
    ).finished
    paper.current?.classList.add('packed') // Inside now; it must not show through the folding envelope
  }
  // On rejection or an unknown outcome: open the flap and bring the letter back out.
  async function reopen() {
    setClosed(false)
    const L = paper.current!
    if (still()) {
      L.classList.remove('packed')
      return
    }
    await sleep(340)
    L.classList.remove('packed')
    const a = letterAnim.current
    if (a) {
      a.reverse()
      await a.finished
      a.cancel()
    }
  }

  // 3 · Fold into a plane: two corners fold in on diagonal hinges, then the centre ridge.
  async function foldUp() {
    flushSync(() => setFolding(true)) // The corners must exist before they fold
    await frame()
    const box = fold.current!
    const corners = box.querySelectorAll<HTMLElement>('.ltCorner')
    const timing = { duration: 220, easing: 'ease-in', fill: 'forwards' as const }
    box.querySelector('.ltFaceClip')!.animate(
      [
        { clipPath: 'polygon(0 0, 77.7% 0, 100% 0, 100% 50%, 100% 100%, 77.7% 100%, 0 100%)' },
        { clipPath: 'polygon(0 0, 77.7% 0, 77.7% 0, 100% 50%, 77.7% 100%, 77.7% 100%, 0 100%)' },
      ],
      timing,
    )
    corners[0].animate([{ transform: 'rotate3d(1, 1, 0, 0deg)' }, { transform: 'rotate3d(1, 1, 0, 180deg)' }], timing)
    await corners[1].animate([{ transform: 'rotate3d(1, -1, 0, 0deg)' }, { transform: 'rotate3d(1, -1, 0, 180deg)' }], timing)
      .finished
    // Centre ridge: the folded envelope turns edge-on.
    await box.animate([{ transform: 'perspective(900px) rotateX(0deg)' }, { transform: 'perspective(900px) rotateX(88deg)' }], {
      duration: 200,
      easing: 'ease-in',
      fill: 'forwards',
    }).finished
  }

  // 4 · Bank up and left, loop above the title, then accelerate off the upper right.
  async function fly() {
    const sec = section.current!.getBoundingClientRect()
    const e = env.current!.getBoundingClientRect()
    const t = title.current!.getBoundingClientRect()
    const W = sec.width
    const S = { x: e.right - sec.left, y: e.top + e.height / 2 - sec.top } // The nose
    const P = { x: t.left - sec.left + t.width * 0.62, y: Math.max(40, t.top - sec.top + t.height * 0.55) }
    const R = Math.max(34, Math.min(70, W * 0.045))
    const d = [
      `M ${S.x} ${S.y}`,
      `C ${S.x + R * 2.4} ${S.y} ${P.x + R * 5} ${P.y + R * 0.4} ${P.x} ${P.y}`,
      `C ${P.x - R * 1.3} ${P.y - R * 0.05} ${P.x - R * 1.1} ${P.y - R * 1.9} ${P.x} ${P.y - R * 1.9}`,
      `C ${P.x + R * 1.2} ${P.y - R * 1.9} ${P.x + R * 1.1} ${P.y + R * 0.2} ${P.x + R * 0.2} ${P.y + R * 0.5}`,
      `C ${P.x + R * 4} ${P.y + R * 1.2} ${W * 0.82} ${P.y - R} ${W + 240} ${-R * 3}`,
    ].join(' ')
    const plane = flyer.current!,
      svg = trail.current!
    svg.setAttribute('viewBox', `0 0 ${W} ${sec.height}`)
    svg.querySelectorAll('path').forEach((p) => p.setAttribute('d', d))
    plane.style.offsetPath = `path('${d}')`
    flushSync(() => setPhase('flying'))
    await frame()
    // Match the nose: the plane opens out of the edge-on envelope.
    await plane.animate([{ scale: '1 0.06' }, { scale: '1 1' }], { duration: 160, easing: 'ease-out', fill: 'forwards' })
      .finished
    const len = (svg.querySelector('.ltTrailPath') as SVGPathElement).getTotalLength()
    const flight = { duration: 1100, easing: 'cubic-bezier(.42, 0, .9, .55)', fill: 'forwards' as const }
    const [reveal, erase] = svg.querySelectorAll<SVGPathElement>('mask path')
    for (const p of [reveal, erase]) p.style.strokeDasharray = `${len} ${len}`
    reveal.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], flight)
    // The tail fades: an eraser follows the head a little behind.
    erase.animate([{ strokeDashoffset: len }, { strokeDashoffset: len }, { strokeDashoffset: 0 }], {
      ...flight,
      duration: 1500,
    })
    await plane.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], flight).finished
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy.current) return // No duplicate submits
    const found = check(draft)
    setErrors(found)
    const first = (['name', 'email', 'message'] as Field[]).find((f) => found[f])
    if (first) {
      inputs.current[first]?.focus()
      setStatus({ tone: 'error', text: 'Please fix the highlighted fields.' })
      return
    }
    const clean = { name: draft.name.trim(), email: draft.email.trim(), message: draft.message.trim() }

    if (!direct) {
      const link = document.createElement('a')
      link.href = mailto(clean) // The draft stays in the form
      link.click()
      setStatus({ tone: 'info', text: `Send from your email app to finish. If it didn’t open, write to ${email}.` })
      return
    }

    busy.current = true
    setPhase('sending')
    setResult(undefined)
    setStatus({ tone: 'info', text: 'Sending…' })
    statusBox.current?.focus({ preventScroll: true })
    const request = send(clean) // Starts at once; the envelope closes meanwhile.
    try {
      await pack()
      await sealUp()
    } catch {
      paper.current?.classList.add('packed')
    }
    const outcome: Outcome = await request // Waits here, sealed, while pending
    if (outcome.kind === 'delivered' || outcome.kind === 'accepted') {
      if (!still()) {
        try {
          flushSync(() => setPhase('folding'))
          await foldUp()
          await fly()
        } catch {
          // The animation is decoration: the outcome below is what counts.
        }
      }
      setResult(outcome.kind)
      setPhase('done')
      setStatus({
        tone: 'info',
        text:
          outcome.kind === 'delivered'
            ? 'Your message was delivered.'
            : 'Your message was accepted by the mail service. Delivery isn’t confirmed yet.',
      })
      busy.current = false
      return
    }
    await reopen()
    setPhase('idle')
    setStatus(
      outcome.kind === 'unknown'
        ? {
            tone: 'error',
            text: `No answer after ${TIMEOUT / 1000} seconds, so it’s unclear whether your message was sent. Nothing was resent. You can try again, or email ${email} directly.`,
            retry: true,
          }
        : { tone: 'error', text: `Your message wasn’t sent. ${outcome.detail} Your text is still here.`, retry: true },
    )
    busy.current = false
  }

  function writeAnother() {
    letterAnim.current?.cancel()
    letterAnim.current = undefined
    paper.current?.classList.remove('packed')
    fold.current?.getAnimations().forEach((a) => a.cancel())
    flyer.current?.getAnimations().forEach((a) => a.cancel())
    trail.current?.querySelectorAll('path').forEach((p) => p.getAnimations().forEach((a) => a.cancel()))
    setFolding(false)
    setClosed(false)
    setResult(undefined)
    setStatus(undefined)
    setDraft(EMPTY)
    setErrors({})
    setPhase('idle')
    requestAnimationFrame(() => inputs.current.name?.focus())
  }

  useEffect(() => {
    if (status?.retry) retryButton.current?.focus({ preventScroll: true })
  }, [status])
  useEffect(() => {
    if (phase === 'done') requestAnimationFrame(() => anotherButton.current?.focus({ preventScroll: true }))
  }, [phase])

  const locked = phase !== 'idle'
  const field = (name: Field, label: string, type = 'text', auto = '') => {
    const Tag = name === 'message' ? 'textarea' : 'input'
    return (
      <div className={'ltField' + (errors[name] ? ' invalid' : '')}>
        <label htmlFor={'lt-' + name}>
          <span>{label}</span>
          {errors[name] && (
            <span className="ltErr" id={'lt-' + name + '-err'}>
              {errors[name]}
            </span>
          )}
        </label>
        <Tag
          id={'lt-' + name}
          ref={(el: HTMLInputElement | HTMLTextAreaElement | null) => {
            inputs.current[name] = el
          }}
          name={name}
          type={name === 'message' ? undefined : type}
          autoComplete={auto || undefined}
          rows={name === 'message' ? 2 : undefined}
          value={draft[name]}
          readOnly={locked}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? 'lt-' + name + '-err' : undefined}
          onChange={(e) => update(name, e.target.value)}
        />
      </div>
    )
  }

  return (
    <section
      id="contact"
      ref={section}
      className={'letterSec phase-' + phase}
      aria-labelledby="contactTitle"
    >
      <h2 id="contactTitle" ref={title} aria-label="Let’s talk">
        <svg viewBox="0 -1760 7900 1760" preserveAspectRatio="none" aria-hidden="true">
          <text x="0" y="0" textLength="7900" lengthAdjust="spacingAndGlyphs">
            LET’S TALK
          </text>
        </svg>
      </h2>
      <svg className="ltBrush" viewBox="0 0 720 70" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength={1} d="M40 66C-30 52 160 22 420 16S730 26 700 34" />
        <path pathLength={1} d="M200 46C380 34 560 32 690 38" />
      </svg>

      <div className="ltIntro">
        <p className="ltAvail">
          <i aria-hidden="true" /> Open to remote work
        </p>
        <h3>
          Have a role in mind?
          <br />
          I’d love to hear from you.
        </h3>
        <p className="ltEmail">
          <a href={'mailto:' + email}>{email}</a>
          <button onClick={copy} aria-label="Copy email address">
            {copied === 'Email copied.' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          </button>
          <svg className="ltEmailLine" viewBox="0 0 470 20" preserveAspectRatio="none" aria-hidden="true">
            <path d="M4 14C120 8 330 6 466 9M180 17C260 14 360 13 420 14" />
          </svg>
          <span className="ltCopied" role="status">
            {copied}
          </span>
        </p>
        <ul className="ltLinks">
          {Object.entries({ LinkedIn: linkedin, GitHub: github, WhatsApp: WHATSAPP }).map(([name, url]) => (
            <li key={name}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {name} <ArrowUpRight aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <a className="pill blue ltCv" href="/cv.pdf" download="Mohammed-Fakir-CV.pdf">
          Download CV <ArrowDown />
        </a>
      </div>

      <div className="ltStage">
        <div className="ltMini" aria-hidden="true">
          <svg className="ltMiniTrail" viewBox="0 0 460 130" fill="none" strokeLinecap="round">
            <path d={TRAIL} stroke="#171313" strokeWidth="3.5" strokeDasharray="8 9" />
            <path d="M321 32 Q340 19 374 24 M349 43 Q367 34 384 35 M357 6 Q376 4 391 16" stroke="#fa4109" strokeWidth="5" />
          </svg>
          <Part name="plane" className="ltMiniPlane" />
          <svg className="ltStar" viewBox="0 0 40 50" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
            <path d="M20 2C21 18 23 22 38 25 23 28 21 32 20 48 19 32 17 28 2 25 17 22 19 18 20 2Z" />
          </svg>
        </div>

        <div className="ltPaper" ref={paper}>
          <Part name="paper" className="ltSheet" fill />
          {/* Phones: a taller sheet, natural top and bottom with the airmail band repeated between */}
          <div className="ltSlices" aria-hidden="true">
            <svg className="top" viewBox="0 0 1448 450" overflow="hidden" preserveAspectRatio="none">
              <image href={SHEETS.letter.href} x="0" y="0" width="1448" height="1086" />
            </svg>
            <svg className="mid" viewBox="0 0 1448 8000" overflow="hidden" preserveAspectRatio="xMidYMin slice">
              <defs>
                <pattern id="ltBand" patternUnits="userSpaceOnUse" width="1448" height="140">
                  <image href={SHEETS.letter.href} x="0" y="-450" width="1448" height="1086" />
                </pattern>
              </defs>
              <rect width="1448" height="8000" fill="url(#ltBand)" />
            </svg>
            <svg className="bottom" viewBox="0 590 1448 496" overflow="hidden" preserveAspectRatio="none">
              <image href={SHEETS.letter.href} x="0" y="0" width="1448" height="1086" />
            </svg>
          </div>
          <form className="ltForm" noValidate onSubmit={submit} aria-label="Write to Mohammed">
            <p className="ltDear">
              Dear Mohammed,
              <svg viewBox="0 0 260 16" preserveAspectRatio="none" aria-hidden="true">
                <path d="M4 12C80 4 180 2 256 6" />
              </svg>
            </p>
            {field('name', 'Your name', 'text', 'name')}
            {field('email', 'Your email', 'email', 'email')}
            {field('message', 'Your message')}
            <button className="ltSend" type="submit" aria-disabled={locked || undefined}>
              {!direct ? (
                <>
                  Open email app <Mail aria-hidden="true" />
                </>
              ) : (
                <>
                  Send message <Send aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className={'ltEnv' + (closed ? ' closed' : '') + (folding ? ' folding' : '')} ref={env}>
          <div className="ltFold" ref={fold}>
            <div className="ltFaceClip">
              <Part name="back" className="ltBack" fill />
              <Part name="flap" className="ltFlap" fill />
              <Part name="pocket" className="ltPocket" fill />
              <div className="ltSealWrap" ref={sealRef}>
                <Part name="seal" className="ltSealImg" />
              </div>
            </div>
            {folding &&
              ['top', 'bottom'].map((c) => (
                <div key={c} className={'ltCorner ' + c} aria-hidden="true">
                  {/* Ivory inside first: seen once the blue front turns away */}
                  <div className="ltCornerBack" />
                  <div className="ltCornerFront">
                    <div className="ltCornerFace">
                      <Face />
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {phase === 'done' && result && (
          <div className="ltResult">
            <p className="ltHand" aria-hidden="true">
              {result === 'delivered' ? (
                <>
                  Delivered. Thank you!
                  <br />— Mohammed
                </>
              ) : (
                <>
                  Thanks for writing!
                  <br />— Mohammed
                </>
              )}
            </p>
          </div>
        )}

      </div>

      <div className={'ltStatus' + (status?.tone === 'error' ? ' error' : '')} ref={statusBox} tabIndex={-1}>
        <p role="status" aria-live="polite">
          {SIMULATION && <span className="ltSim">Simulated ({SIMULATION}) · </span>}
          {status?.text}
        </p>
        {status?.retry && (
          <span className="ltStatusActions">
            <button className="ltRetry" ref={retryButton} onClick={(e) => submit(e as unknown as FormEvent)}>
              <RotateCcw aria-hidden="true" /> Try again
            </button>
            <a href={mailto(draft)}>Email directly</a>
          </span>
        )}
        {phase === 'done' && (
          <button className="ltRetry" ref={anotherButton} onClick={writeAnother}>
            Write another
          </button>
        )}
      </div>

      <div className="ltSky" aria-hidden="true">
        <svg className="ltTrail" ref={trail} preserveAspectRatio="none">
          <defs>
            <mask id="ltTrailMask" maskUnits="userSpaceOnUse">
              <path fill="none" stroke="white" strokeWidth="14" strokeLinecap="round" />
              <path fill="none" stroke="black" strokeWidth="18" strokeLinecap="round" />
            </mask>
          </defs>
          <path className="ltTrailPath" mask="url(#ltTrailMask)" />
        </svg>
        <div className="ltFlyer" ref={flyer}>
          <Part name="plane" className="ltFlyerPlane" />
        </div>
      </div>

      <footer className="ltFooter">
        <p>© {year} Mohammed Fakir</p>
        <a
          href="#home"
          onClick={(e) => {
            if (location.hash === '#home' || !location.hash) {
              e.preventDefault()
              scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })
            }
          }}
        >
          Back to top <ArrowUp aria-hidden="true" />
        </a>
      </footer>
    </section>
  )
}
