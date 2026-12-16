import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sprite as FolderPart } from './Certifications'
import { Part as LetterPart } from './Contact'
import './navigation.css'

export const pages = ['Projects', 'About', 'Experience', 'Toolkit', 'Certifications', 'Contact'] as const
type Page = (typeof pages)[number]

// Use the same cutouts and print artwork as the sections themselves.
function Miniature({ page }: { page: Page }) {
  switch (page) {
    case 'Projects':
      return <span className="navBox" />
    case 'About':
      return <img className="navBust" src="/mohammed.webp" alt="" />
    case 'Experience':
      return <img className="navReel" src="/experience/reel.webp" alt="" />
    case 'Toolkit':
      return <span className="navKey" />
    case 'Certifications':
      return (
        <span className="navFolder">
          <FolderPart sheet="hardware" name="back" />
          <FolderPart sheet="cards" name="05" />
          <FolderPart sheet="cards" name="03" />
          <FolderPart sheet="cards" name="02" />
          <FolderPart sheet="cards" name="01" />
          <FolderPart sheet="hardware" name="seal" />
          <FolderPart sheet="hardware" name="pocket" />
          <FolderPart sheet="hardware" name="clip" />
        </span>
      )
    case 'Contact':
      return <LetterPart name="plane" className="navPlane" />
  }
}

function Charm({ page }: { page: Page }) {
  return (
    <span className="navDrop" aria-hidden="true">
      <span className="navSwing">
        <svg className="navCord" viewBox="0 0 100 36" fill="none" strokeLinecap="round">
          <path d="M50 0V28" stroke="#a63709" strokeWidth="3.4" />
          <path d="M49.6 0V28" stroke="#ff6812" strokeWidth="2.4" />
          <path d="M49.1 2V26" stroke="#ffc155" strokeWidth=".7" />
          <circle cx="50" cy="29" r="4.6" stroke="#4b2815" strokeWidth="2.8" />
          <circle cx="50" cy="29" r="4.6" stroke="#ffe4ba" strokeWidth="1.4" />
          <path d="M48 25l4 -2m-4 -1 4 -2" stroke="#f84a04" strokeWidth="2" />
          <path d="M73 25l3 -9m4 13 9 -10m-2 15 9 -3" stroke="var(--red)" strokeWidth="3" />
        </svg>
        <Miniature page={page} />
      </span>
    </span>
  )
}

type Props = { current: string; open: boolean; navigate: (id: string) => void }

export function Navigation({ current, open, navigate }: Props) {
  const [preview, setPreview] = useState<Page | null>(null)
  const nav = useRef<HTMLElement>(null)
  const marked = preview ?? current

  // One continuous ink stroke, sized to the actual label after fonts and layout settle.
  useLayoutEffect(() => {
    const root = nav.current!
    const label = root.querySelector<HTMLElement>('[data-marked]')
    if (!label) return
    const position = () => {
      root.style.setProperty('--ink-x', label.offsetLeft + 'px')
      root.style.setProperty('--ink-w', label.offsetWidth + 'px')
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(root)
    observer.observe(label)
    return () => observer.disconnect()
  }, [marked, open])

  useEffect(() => {
    if (!preview) return
    const dismiss = () => setPreview(null)
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss() }
    window.addEventListener('scroll', dismiss, { passive: true })
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', dismiss)
    return () => {
      window.removeEventListener('scroll', dismiss)
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', dismiss)
    }
  }, [preview])

  return (
    <nav id="pages" ref={nav} className={open ? 'show' : ''} aria-label="Portfolio"
      onPointerLeave={() => setPreview(null)}>
      {pages.map(page => (
        <a key={page} href={'#' + page.toLowerCase()}
          aria-current={current === page ? 'page' : undefined}
          data-marked={marked === page || undefined}
          data-preview={preview === page || undefined}
          onPointerEnter={e => {
            if (e.pointerType === 'mouse' && !open) setPreview(page)
          }}
          onPointerMove={e => {
            if (preview !== page || e.pointerType !== 'mouse') return
            const link = e.currentTarget
            const x = e.clientX - link.getBoundingClientRect().left
            link.style.setProperty('--lean', (6 - 12 * x / link.offsetWidth) + 'deg')
          }}
          onFocus={e => {
            if (e.currentTarget.matches(':focus-visible') && !open) setPreview(page)
          }}
          onBlur={() => setPreview(null)}
          onClick={() => {
            setPreview(null)
            navigate(page.toLowerCase())
          }}>
          <Charm page={page} />
          {page}
        </a>
      ))}
      <svg className="navInk" viewBox="0 0 120 20" preserveAspectRatio="none" aria-hidden="true">
        <path d="M1 13 Q32 1 81 2 C89 2 65 17 55 17 C41 17 58 4 119 5"
          fill="none" stroke="var(--red)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </nav>
  )
}
