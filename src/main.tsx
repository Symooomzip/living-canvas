import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Download, Menu, Shuffle, X } from 'lucide-react'
import { Canvas } from './Canvas'
import { SectionJoin } from './SectionJoin'
import { Radio } from './radio/Radio'
import { About } from './About'
import './sheet.css'
import { Navigation, pages } from './Navigation'
import { Collection, projectOrder } from './Collection'
import { Projects } from './Projects'
import { Press, shouldPress } from './Press'
import { preparePrint } from './print'
import '@fontsource/anton/latin-400.css'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/caveat'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import './mobile.css'
import './transitions.css'

// One continuous page: hero, Projects, then the About story down to Contact.
// Each hash is a place on the page; the hash only moves the scroll.
const places = ['home', ...pages.map(p => p.toLowerCase())]
const placeOf = (hash = location.hash) => {
  const id = hash.slice(1).split('/')[0]
  return places.includes(id) ? id : 'home'
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
function go(id: string, smooth: boolean) {
  const behavior = smooth && !still() ? 'smooth' : 'instant'
  if (id === 'home') scrollTo({ top: 0, behavior })
  else document.getElementById(id)?.scrollIntoView({ behavior })
}

// A project's case study opens over the page and closes back to the carousel.
function CaseStudy({ close }: { close: (home?: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="gallery"
      aria-labelledby="panelTitle"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        close()
      }}
    >
      <Projects dismiss={() => close(true)} inside setInside={(open) => open || close()} />
    </dialog>
  )
}

function App() {
  const [scene, setScene] = useState(0)
  const [menu, toggle] = useState(false)
  const [caseOpen, setCaseOpen] = useState(false)
  const [pressing, setPressing] = useState(shouldPress)
  const menuButton = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    // Wait a frame so the sections have their size before jumping to a deep link.
    const first = requestAnimationFrame(() => placeOf() !== 'home' && go(placeOf(), false))
    const onHash = () => {
      go(placeOf(), true)
      toggle(false)
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      cancelAnimationFrame(first)
      window.removeEventListener('hashchange', onHash)
    }
  }, [])
  // Follow the visible section even when scrolling without changing the hash.
  const [navAt, setNavAt] = useState('')
  useEffect(() => {
    const marks = pages.map(name => [document.getElementById(name.toLowerCase()), name] as const)
    const check = () => {
      const mid = innerHeight * 0.5
      let at = ''
      for (const [el, name] of marks) {
        if (el && el.getBoundingClientRect().top < mid) at = name
      }
      setNavAt(at)
    }
    check()
    addEventListener('scroll', check, { passive: true })
    addEventListener('resize', check)
    return () => {
      removeEventListener('scroll', check)
      removeEventListener('resize', check)
    }
  }, [])
  function closeCase(home = false) {
    setCaseOpen(false)
    // The carousel follows whichever project the case study ended on.
    window.dispatchEvent(new Event('projectschange'))
    history.replaceState(null, '', home ? '#home' : '#projects')
    if (home) {
      requestAnimationFrame(() => {
        go('home', true)
        document.querySelector<HTMLElement>('header .logo')?.focus({ preventScroll: true })
      })
      return
    }
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
  }
  return (
    <main
      className="home aboutView"
      data-section={navAt}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && menu) {
          toggle(false)
          menuButton.current?.focus()
        }
      }}
      onPointerDown={(e) => {
        if (menu && !(e.target as Element).closest('header')) toggle(false)
      }}
    >
      <header>
        <a
          href="#home"
          className="logo"
          aria-label="Mohammed Fakir home"
          onClick={() => {
            toggle(false)
            if (placeOf() === 'home') go('home', true)
          }}
        >
          <img src="/mf.svg" alt="MF" />
        </a>
        <Navigation current={navAt} open={menu} navigate={id => {
          toggle(false)
          // Same hash: no hashchange, so scroll there directly.
          if (location.hash === '#' + id) go(id, true)
        }} />
        <a
          className="pill talk"
          href="#contact"
          onClick={() => {
            toggle(false)
            if (location.hash === '#contact') go('contact', true)
          }}
        >
          Let’s talk <ArrowUpRight />
        </a>
        <button
          className="menu"
          aria-controls="pages"
          aria-expanded={menu}
          aria-label="Menu"
          ref={menuButton}
          onClick={() => toggle(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <section className="hero" id="home" aria-label="Introduction">
        <Canvas scene={scene} />
        <div className="intro">
          <p>Data Scientist &amp; AI Engineer</p>
          <div className="actions">
            <a
              className="pill blue"
              href="#projects"
              onClick={() => {
                if (location.hash === '#projects') go('projects', true)
              }}
            >
              View projects <ArrowDownRight />
            </a>
            <a className="pill outline" href="/cv.pdf" download="Mohammed-Fakir-CV.pdf">
              Download CV <Download />
            </a>
          </div>
        </div>
        <button className="shuffle" onClick={() => setScene((s) => (s + 1) % 3)}>
          <Shuffle key={scene} />
          Shuffle scene
        </button>
        <span className="srOnly" role="status">
          Scene {scene + 1} of 3
        </span>
      </section>
      <SectionJoin into="projects" />
      <section className="projectsSection" id="projects" aria-labelledby="projectsTitle">
        <Collection
          inline
          initial={projectOrder[0]}
          dismiss={() => go('home', true)}
          open={(item) => {
            opener.current = document.activeElement as HTMLElement
            history.replaceState(null, '', '#projects/' + (item.repo || 'customer-lifetime-value'))
            setCaseOpen(true)
          }}
        />
      </section>
      <About />
      <Radio hidden={menu || pressing || caseOpen} />
      {caseOpen && <CaseStudy close={closeCase} />}
      {pressing && <Press onDone={() => setPressing(false)} />}
    </main>
  )
}
preparePrint()
const root = createRoot(document.getElementById('root')!)
root.render(<App />)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
