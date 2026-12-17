import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, X, Volume2, VolumeX, RotateCcw } from 'lucide-react'
import { projectOrder } from '../Collection'
import roles from '../roles.json'
import { answer, covers, prompts, type Answer } from './portfolio'
import { askWorker } from './client'
import { cards, findCard } from './knowledge'
import { emptyMemory, remember, shortcut, contextualFallback, replyLanguage } from './conversation'
import type { RadioResult, ReplyType } from './protocol'
import './radio.css'

function Wave() {
  return <span className="mfWave" aria-hidden="true">
    {[18,35,58,27,48,91,68,34,61,100,58,25,48,75,34,55,28,16].map((h,i) =>
      <i key={i} style={{height:h+'%',animationDelay: -i*.13+'s'}} />)}
  </span>
}

function Ticket({ reply, close }: { reply: Answer; close: () => void }) {
  if (!reply.link) return null
  const href = reply.link
  const index = reply.project
  const project = index === undefined ? undefined : projectOrder[index]
  const cell = index === undefined ? 0 : covers[index]
  return <a className={project ? 'mfTicket' : 'mfLink'} href={href}
    download={href === '/cv.pdf' ? 'Mohammed-Fakir-CV.pdf' : undefined}
    onClick={e => {
      if (!href.startsWith('#') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      close()
      const target = document.getElementById(href.slice(1).split('/')[0])
      if (href.startsWith('#experience/')) window.dispatchEvent(new CustomEvent('experiencechange', {detail:href}))
      if (location.hash === href) {
        e.preventDefault()
        target?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'})
        if (project) window.dispatchEvent(new Event('projectschange'))
      }
      if (target) {
        target.tabIndex = -1
        target.focus({preventScroll:true})
      }
    }}>
    {project && <span className="mfCover" style={{
      backgroundImage: 'url(/work/boxes-' + (cell < 6 ? 'a' : 'b') + '.webp)',
      backgroundPosition: (cell%3)*50 + '% ' + (cell%6 < 3 ? 0 : 100) + '%'
    }} />}
    <span>{project && <strong>{project.title}</strong>}{reply.label}</span>
    <ArrowUpRight size={21} />
  </a>
}

const endpoint = import.meta.env.DEV && import.meta.env.MODE === 'radio'
  ? 'http://127.0.0.1:8787/api/radio'
  : import.meta.env.VITE_RADIO_URL || ''

function fromEvidence(result: RadioResult): Answer {
  const link = findCard(result.cards[0] ?? 'contact')!.link
  const index = projectOrder.findIndex(p => link === '#projects/' + (p.repo || 'customer-lifetime-value'))
  const role = roles.find(r=>link==='#experience/'+r.id)
  const label = role ? role.year+' · '+role.title : link === '/cv.pdf' ? 'Download CV' : link === '#contact' ? 'Ask Mohammed' : 'Take me there'
  return { text: result.text, link, label, project: index < 0 ? undefined : index }
}

type Turn = { question: string; reply?: Answer; ai?: boolean; ids?: string[]; type?: ReplyType }

function suggestionsFor(reply:Answer) {
  return cards.filter(c=>c.link===reply.link).slice(0,1).map(c=>c.id)
}

const missing = {
  en:'I don’t have evidence for that. Mohammed can fill in the details, or we can explore his projects.',
  fr:'Je n’ai pas cette information. Vous pouvez poser la question à Mohammed.',
  ar:'لا أجد هذه المعلومة في الملف. يمكنك سؤال محمد مباشرة.',
  ma:'ما عنديش هاد المعلومة. تقدر تسول محمد مباشرة.',
}

export function Radio({ hidden }: { hidden: boolean }) {
  const dock = useRef<HTMLDivElement>(null)
  // Keep the floating mic clear of the carousel pager without touching its motion loop.
  useEffect(() => {
    const bar = document.querySelector('#projects .consoleBar')
    const node = dock.current
    if (!bar || !node) return
    let frame = 0
    const place = () => {
      frame = 0
      const y = bar.getBoundingClientRect()
      const mobile = window.innerWidth <= 760
      const base = mobile ? 92 : innerHeight * .12
      const bottom = innerHeight - base
      const overlap = y.top < bottom + 14 && y.bottom > bottom - 76
      const lift = overlap ? Math.ceil(bottom + 14 - y.top) : 0
      node.style.setProperty('--mf-lift', lift + 'px')
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(place) }
    place()
    window.addEventListener('scroll', schedule, {passive:true})
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])
  const dialog = useRef<HTMLDialogElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [station, setStation] = useState(0)
  const [choices, setChoices] = useState(true)
  const [sound,setSound] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  useEffect(()=>()=>{ void audio.current?.close() },[])
  function clickSound() {
    const ctx=audio.current
    if (!ctx || ctx.state!=='running') return
    const note=ctx.createOscillator(), gain=ctx.createGain()
    note.type='triangle'
    note.frequency.setValueAtTime(850,ctx.currentTime)
    note.frequency.exponentialRampToValueAtTime(160,ctx.currentTime+.055)
    gain.gain.setValueAtTime(.09,ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.06)
    note.connect(gain).connect(ctx.destination)
    note.start()
    note.stop(ctx.currentTime+.065)
  }
  async function toggleSound() {
    if(sound){setSound(false);return}
    try {
      audio.current ??= new AudioContext()
      await audio.current.resume()
      setSound(true)
      clickSound()
    } catch { setSound(false) }
  }
  const last = turns[turns.length-1]
  const pending = !!last && !last.reply
  const close = () => dialog.current?.close()
  useEffect(() => { if (hidden) dialog.current?.close() }, [hidden])
  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [open, turns, choices, station])
  useEffect(() => {
    if (!pending) return
    const controller = new AbortController()
    const memory=turns.slice(0,-1).reduce((m,t)=>remember(m,t.question,t.ids ?? [],t.reply?.text,t.type),emptyMemory)
    const direct=shortcut(last.question,memory)
    const remote = endpoint && !direct && !prompts.includes(last.question)
    const timer = window.setTimeout(async () => {
      const result = remote ? await askWorker(endpoint, last.question, controller.signal,fetch,memory) : undefined
      if (controller.signal.aborted) return
      const previous = turns.slice(0,-1).reverse().find(t => t.reply?.project !== undefined)
      // The AI's own reply wins, including small talk and clarifying questions.
      // Then the follow-up rules ("another one", "compare them"). "unknown" shows a fixed
      // message; no reply at all (Worker down or every provider rejected) uses the local guide.
      const spoken=result && result.type!=='unknown' ? result : undefined
      const selected=direct ?? spoken ?? contextualFallback(last.question,memory,result?.type==='unknown')
      const reply = selected ? (selected.cards.length ? fromEvidence(selected) : {text:selected.text})
        : result ? {text:missing[replyLanguage(last.question,memory)],link:'#contact',label:'Ask Mohammed'}
        : answer(last.question,previous?.reply?.project)
      const ids=selected?.cards ?? suggestionsFor(reply)
      const type:ReplyType=selected?.type ?? (result ? 'unknown' : 'answer')
      setTurns(current=>current===turns ? [...turns.slice(0,-1), { ...last, reply, ids, type, ai: !!spoken && selected===spoken }] : current)
    }, remote || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 620)
    return () => { clearTimeout(timer); controller.abort() }
  }, [pending, turns])
  function ask(value: string) {
    if (pending || !value.trim()) return
    if(sound) clickSound()
    setChoices(false)
    setTurns(t => [...t.slice(-19), {question:value.trim()}])
    if (value === draft) setDraft('')
    input.current?.focus({preventScroll:true})
  }
  return <div className="mfRadio" ref={dock} hidden={hidden}>
    <button className="mfLaunch" aria-label="Ask Mohammed’s portfolio guide" aria-haspopup="dialog"
      aria-expanded={open} onClick={() => { dialog.current?.showModal(); setOpen(true) }}>
      <img src="/mf-radio/launcher-small.webp" alt="" />
      <b>Ask me</b><Wave />
    </button>
    <dialog className="mfPanel" ref={dialog} aria-labelledby="mfTitle" data-printing={pending} data-typing={!!draft}
      onClose={() => setOpen(false)}
      onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div className="mfUnit">
        <div className="mfConsole">
          <div className="mfControls">
            <strong id="mfTitle">MF. RADIO</strong><Wave /><i className="mfLamp" />
            <button className="mfDial" title="Tune to more questions" aria-label="Show more suggested questions"
              disabled={pending} onClick={() => {if(sound) clickSound();setChoices(true);setStation(s => s+1)}}>
              <img alt="" src="/mf-radio/dial.webp" style={{transform:'rotate('+station*95+'deg)'}} />
            </button>
            <button className="mfClose" aria-label="Close guide" onClick={close}><X size={18}/></button>
          </div>
        </div>
        <div className="mfPaper">
          <div className="mfLabel">Portfolio guide <span role="status">• {pending ? 'Tuning' : last?.ai ? 'AI' : 'Local'}</span>
            <button aria-label="Radio sound" aria-pressed={sound} onClick={toggleSound}>{sound?<Volume2 size={17}/>:<VolumeX size={17}/>}</button>
            <button aria-label="Clear conversation" disabled={!turns.length} onClick={()=>{setTurns([]);setDraft('');setChoices(true);input.current?.focus()}}><RotateCcw size={16}/></button>
          </div>
          <div className="mfScroll" ref={log}>
            <div role="log" aria-live="polite" aria-label="Conversation">
              {!turns.length && <div className="mfWelcome"><strong>Ask Mohammed<span>.</span></strong>
                <p>I’m your portfolio guide. What would you like to explore?</p></div>}
              {turns.map((turn,i) => <div key={i} className="mfTurn">
                <div className="mfQuestion" dir="auto">{turn.question}</div>
                {turn.reply ? <div className="mfReply">
                  <p dir="auto">{turn.reply.text}</p>
                  <Ticket reply={turn.reply} close={close}/>
                  {turn.ids?.filter((id,j,ids)=>j>0 && ids.findIndex(other=>findCard(other)?.link===findCard(id)?.link)===j)
                    .map(id=><Ticket key={id} reply={fromEvidence({type:'answer',text:'',cards:[id]})} close={close}/>)}
                </div> : <div className="mfPending">Printing…</div>}
              </div>)}
            </div>
            {choices && <div className="mfChoices">
              {prompts.slice(station%2*3, station%2*3+3).map(q =>
                <button key={q} onClick={() => ask(q)}>{q}<ArrowUpRight size={17}/></button>)}
            </div>}
          </div>
          {endpoint && <small className="mfPrivacy">AI providers may receive your question and the last four questions and replies. Leave out personal details.</small>}
          <form className="mfForm" onSubmit={e => {e.preventDefault();ask(draft)}}>
            <input ref={input} dir="auto" aria-label="Ask a question" maxLength={300} value={draft}
              placeholder={turns.length ? 'Ask a follow-up…' : 'Ask a question…'}
              onChange={e => setDraft(e.target.value)} />
            <button aria-label="Send question" disabled={pending || !draft.trim()}><ArrowRight/></button>
          </form>
        </div>
      </div>
    </dialog>
  </div>
}
