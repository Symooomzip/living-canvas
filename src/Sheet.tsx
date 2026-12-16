import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, Copy, Download, X } from 'lucide-react'
import { desk, roles, github, linkedin, email, skills } from './data'
import './sheet.css'

import { Projects } from './Projects'
export const pages = ['Projects', 'About', 'Experience', 'Contact'] as const
export type Page = (typeof pages)[number]

function About() {
  return (
    <>
      <h3>I’m Mohammed Fakir.</h3>
      <p>
        I started out building websites. Then I got curious about what they could learn from data. Today, I
        build <em>both sides.</em>
      </p>
      {desk
        .filter((d) => d.title !== 'About me')
        .reverse()
        .map((d) => (
          <details key={d.title} open>
            <summary>{d.title}</summary>
            <p>{d.text}</p>
          </details>
        ))}
      <details>
        <summary>My toolkit</summary>
        {skills.map((s) => (
          <p key={s.title}>
            <strong>{s.title}</strong>
            <br />
            {s.tools.join(' · ')}
          </p>
        ))}
      </details>
      <div className="links">
        <a className="pill blue" href="/cv.pdf" download="Mohammed-Fakir-CV.pdf">
          Download CV <Download />
        </a>
      </div>
    </>
  )
}

function Experience() {
  return (
    <>
      {roles.map((r) => (
        <article key={r.date}>
          <small>
            {r.date} · {r.company}
          </small>
          <h3>{r.role}</h3>
          <strong>{r.where}</strong>
          <p>{r.text}</p>
          <small>{r.stack.join(' · ')}</small>
        </article>
      ))}
    </>
  )
}

function Contact() {
  const [notice, set] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(email)
      set('Copied')
    } catch {
      set('Select the address to copy it.')
    }
    setTimeout(() => set(''), 2300)
  }
  return (
    <>
      <small className="available">Open to remote work</small>
      <h3>
        Have a role in mind?
        <br />
        I’d love to hear from you.
      </h3>
      <div className="email">
        <a href={'mailto:' + email}>{email}</a>
        <button aria-label="Copy email" onClick={copy}>
          {notice === 'Copied' ? <Check /> : <Copy />}
        </button>
      </div>
      <div role="status">{notice}</div>
      <div className="links">
        {Object.entries({ LinkedIn: linkedin, GitHub: github, WhatsApp: 'https://wa.me/212660689500' }).map(
          ([name, url]) => (
            <a key={name} href={url} target="_blank" rel="noreferrer">
              {name} <ArrowUpRight size={17} />
            </a>
          ),
        )}
      </div>
      <a className="pill blue" href={'mailto:' + email}>
        Write an email <ArrowUpRight />
      </a>
    </>
  )
}

export function Sheet({ page, dismiss }: { page: Page; dismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [inside, setInside] = useState(false)
  const Body = page === 'Projects' ? null : { About, Experience, Contact }[page]
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    if (dialog.classList.contains('gallery')) dialog.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={Body ? '' : 'gallery'}
      onCancel={(e) => {
        if (e.defaultPrevented || e.target !== e.currentTarget) return
        e.preventDefault()
        if (!Body && inside) setInside(false)
        else dismiss()
      }}
      aria-labelledby="panelTitle"
      onClick={(e) => {
        if (e.currentTarget === e.target) dismiss()
      }}
    >
      {Body ? (
        <div className="panel">
          <div className="panelTop">
            <h2 id="panelTitle">{page === 'Contact' ? 'Let’s talk' : page}</h2>
            <button onClick={dismiss} className="closePanel" aria-label="Close">
              <X />
            </button>
          </div>
          <Body />
        </div>
      ) : (
        <Projects dismiss={dismiss} inside={inside} setInside={setInside} />
      )}
    </dialog>
  )
}
