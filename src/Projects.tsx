import { Collection, projectOrder } from './Collection'
import { useEffect, useState, useRef } from 'react'
import { ArrowUpRight, ArrowLeft, ArrowRight, Maximize2, X, ChevronDown } from 'lucide-react'
import { projects, categories, archive, github } from './data'
import './projects.css'

const flows = [
  ['12-lead ECG', 'Browser inference', 'Training feedback'],
  ['Sales question', 'Qwen + LoRA', 'SQLite', 'Chart'],
  ['Python prompt', 'Base + LoRA', 'Paired outputs'],
  ['HCP data', 'Python pipeline', 'Three.js map'],
  ['Question', 'Law search', 'Quote check', 'Answer'],
  ['QR ticket', 'SQLite queue', 'Live displays'],
  ['Repair ticket', 'Workshop photos', 'Front desk'],
  ['Aerial image', 'VMUNet', 'Spill mask'],
  ['Video frame', 'YOLOv8', 'Detection overlay'],
  ['Sales records', 'SQL warehouse', 'Churn model', 'Power BI'],
  ['News + posts', 'MongoDB', 'Sentiment scores', 'Power BI'],
]
const num = (i: number) => String(i + 1).padStart(2, '0')
const slug = (p: (typeof projects)[number]) => p.repo || 'customer-lifetime-value'

export function Projects({
  dismiss,
  inside,
  setInside,
}: {
  dismiss: () => void
  inside: boolean
  setInside: (value: boolean) => void
}) {
  const [directory, setDirectory] = useState(false)
  const [category, filter] = useState<string>('All')
  const [selection, set] = useState(
    () => projects.find((p) => slug(p) === location.hash.split('/')[1]) || projects[2],
  )
  const [shot, show] = useState(0)
  const zoom = useRef<HTMLDialogElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const [more, expand] = useState(false)
  const p = selection
  const list = projectOrder.filter((item) => category === 'All' || item.category === category)
  const index = list.indexOf(p)
  const count = p.images.length
  function select(item: typeof p) {
    set(item)
    show(0)
    expand(true)
    setDirectory(false)
    history.replaceState(null, '', '#projects/' + slug(item))
    top.current?.scrollTo(0, 0)
  }
  function step(delta: number) {
    select(list[(index + delta + list.length) % list.length])
  }
  function slide(delta: number) {
    show((s) => (s + delta + count) % count)
  }
  useEffect(() => {
    function syncLink() {
      if (!location.hash.startsWith('#projects')) return
      filter('All')
      set(projects.find((item) => slug(item) === location.hash.split('/')[1]) || projects[2])
      show(0)
      expand(true)
    }
    window.addEventListener('hashchange', syncLink)
    return () => window.removeEventListener('hashchange', syncLink)
  }, [])
  useEffect(() => {
    if (!inside) return
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.altKey || e.metaKey || e.ctrlKey) return
      const delta = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      if (delta) {
        e.preventDefault()
        if (zoom.current?.open) slide(delta)
        else step(delta)
      }
    }
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  })

  if (!inside)
    return (
      <Collection
        initial={p}
        dismiss={dismiss}
        open={(item) => {
          setDirectory(false)
          filter('All')
          select(item)
          setInside(true)
        }}
      />
    )
  const controls = count > 1 && (
    <>
      <button aria-label="Previous screenshot" onClick={() => slide(-1)}>
        <ArrowLeft />
      </button>
      <span>
        {num(shot)} / {count}
      </span>
      <button aria-label="Next screenshot" onClick={() => slide(1)}>
        <ArrowRight />
      </button>
    </>
  )
  return (
    <div className={directory ? 'work indexMode' : 'work caseMode'} ref={top}>
      <div className="workHead">
        <button onClick={dismiss} aria-label="Home">
          <img src="/mf.svg" alt="MF" />
        </button>
        <button className="caseMenu" aria-expanded={directory} onClick={() => setDirectory(!directory)}>
          {directory ? 'Hide index' : 'All projects'} <ChevronDown size={16} />
        </button>
        <button className="backHome" onClick={() => setInside(false)}>
          Back to orbit <X size={20} />
        </button>
      </div>
      <div className="spread">
        {directory && (
          <div className="directory">
            <div className="mast">
              <h2 id="panelTitle">Projects</h2>
              <em>{projects.length}</em>
            </div>
            <div className="filters">
              {categories.map((c) => (
                <button
                  key={c}
                  aria-pressed={c === category}
                  onClick={() => {
                    filter(c)
                    select(c === 'All' ? p : projectOrder.find((item) => item.category === c)!)
                    setDirectory(true)
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="list">
              {list.map((item) => (
                <button key={item.title} onClick={() => select(item)} aria-pressed={p === item}>
                  <small>{num(projectOrder.indexOf(item))}</small>
                  {item.title}
                  <ArrowRight />
                </button>
              ))}
            </div>
            <div className="mobileIndex">
              <select
                aria-label="Choose project"
                value={index}
                onChange={(e) => select(list[Number(e.target.value)])}
              >
                {list.map((item, i) => (
                  <option key={item.title} value={i}>
                    {num(projectOrder.indexOf(item))}　{item.title}
                  </option>
                ))}
              </select>
              <ChevronDown />
              <button onClick={() => step(-1)} aria-label="Previous project">
                <ArrowLeft />
              </button>
              <button onClick={() => step(1)} aria-label="Next project">
                <ArrowRight />
              </button>
            </div>
          </div>
        )}
        <article className="feature" key={p.title} aria-live="polite">
          <div className="frame">
            <button
              className="preview"
              aria-label={'Enlarge ' + p.title + ' screenshot'}
              onClick={() => zoom.current?.showModal()}
            >
              <img src={p.images[shot]} alt={p.captions[shot]} />
              <i>
                <Maximize2 size={18} />
              </i>
            </button>
            <div className="strip">
              <b>{p.captions[shot]}</b>
              {controls}
            </div>
          </div>
          <div className="caseText">
            <div className="featureTitle">
              <h3 id={directory ? undefined : 'panelTitle'}>{p.title}</h3>
              <strong>{p.metric}</strong>
            </div>
            <p>{p.intro}</p>
            <div className="workLinks">
              {p.live && (
                <a className="pill blue" href={p.live} target="_blank" rel="noreferrer">
                  Live demo <ArrowUpRight />
                </a>
              )}
              {p.repo ? (
                <a className="pill outline" href={github + '/' + p.repo} target="_blank" rel="noreferrer">
                  {p.title === 'MécaTrack' ? 'Walkthrough' : 'GitHub'} <ArrowUpRight />
                </a>
              ) : (
                <span>Private project · demo data</span>
              )}
              <button onClick={() => expand(!more)} aria-expanded={more}>
                Architecture & results {more ? '−' : '+'}
              </button>
            </div>
            {more && (
              <>
                <ol className="pipeline">
                  {flows[projects.indexOf(p)].map((stage) => (
                    <li key={stage}>{stage}</li>
                  ))}
                </ol>
                <p className="detail">{p.detail}</p>
              </>
            )}
            <footer>{p.stack.join('  /  ')}</footer>
          </div>
        </article>
        {!directory && (
          <div className="caseNav">
            <button onClick={() => step(-1)}>
              <ArrowLeft /> Previous
            </button>
            <span>{p.category}</span>
            <button onClick={() => step(1)}>
              Next <ArrowRight />
            </button>
          </div>
        )}
        <details className="archive">
          <summary>More on GitHub ({archive.length})</summary>
          {archive.map(([title, path]) => (
            <a key={path} href={github + '/' + path} target="_blank" rel="noreferrer">
              {title} ↗
            </a>
          ))}
        </details>
      </div>
      <dialog
        ref={zoom}
        className="lightbox"
        aria-label={p.title + ' screenshots'}
        onCancel={(e) => e.stopPropagation()}
      >
        <button aria-label="Close screenshot" onClick={() => zoom.current?.close()}>
          <X />
        </button>
        <img src={p.images[shot]} alt={p.captions[shot]} />
        <div className="strip">
          <b>{p.captions[shot]}</b>
          {controls}
        </div>
      </dialog>
    </div>
  )
}
