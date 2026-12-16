import { cards } from '../src/radio/knowledge.ts'
import { canonical, focus, type Memory } from '../src/radio/conversation.ts'
import vectors from './vectors.json' with { type:'json' }
import { model, embedQuery, normalized } from './embedding.ts'
import { dislogRoles } from '../src/radio/dislog.ts'

const rows=new Map(vectors.rows.map(row=>[row.id,row]))
const index=cards.map(card=>{
  const row=rows.get(card.id)
  const vector=row?.text===card.text && model===vectors.model ? normalized(row.vector) : undefined
  return {card,vector,words:new Set(canonical(card.id+' '+card.text).split(' '))}
})
const stop=new Set('and who how what was has with use does did his her the for this tell mohammed fakir project projects about can you les des une est ses pour dans built he she get him used which where worked have there'.split(' '))

export function rank(question:string,memory:Memory,query?:number[]) {
  const f=focus(question,memory)
  const q=canonical(question)
  const roles=dislogRoles(q,memory)
  const terms=[...new Set(q.split(' ').filter(w=>w.length>1&&!stop.has(w)))]
  const pinned=new Set(f.slugs.flatMap(s=>['project:'+s,'stack:'+s,'result:'+s]))
  for(const id of roles) pinned.add(id)
  const scores=index.filter(({card})=>{
    if(!roles.length) return true
    if(card.id.startsWith('role:')) return roles.includes(card.id)
    if(card.link==='#experience/software') return roles.includes('role:software')
    if(card.link==='#projects/customer-lifetime-value') return roles.includes('role:data')
    return !card.link.startsWith('#projects/')
  }).map(({card,vector,words})=>{
    const similarity=query && vector ? vector.reduce((sum,n,i)=>sum+n*query[i],0) : 0
    const matches=terms.filter(t=>words.has(t)).length
    let score=similarity+matches*(vector?.length ? .065 : .18)
    if(pinned.has(card.id)) score+=3
    if(card.id.startsWith('skill:') && terms.includes(card.id.slice(6))) score+=1
    if(card.id==='education' && /stud|education|university|master|degree|etudes|قرا|درس/.test(q)) score+=2
    if(card.id==='profile' && /who|profile|introduce|about him|parcours|من هو/.test(q)) score+=2
    if(card.id==='contact' && /contact|hire|email|remote|reach/.test(q)) score+=2
    if(card.id.startsWith('credential:') && /certif|credential|شهاد/.test(q)) score+=1
    if(card.id.startsWith('role:') && /experience|internship|jobs|worked|dislog/.test(q)) score+=1
    if(!f.slugs.length && memory.recent[memory.recent.length-1]?.cards.includes(card.id)) score+=.08
    return {card,score}
  })
  return scores.filter(({card})=>!f.another || !card.link.startsWith('#projects/') ||
    f.slugs.includes(card.link.slice(10))).sort((a,b)=>b.score-a.score).slice(0,Math.max(10,pinned.size+2)).map(r=>r.card)
}

export async function retrieve(question:string,memory:Memory,key:string|undefined,signal:AbortSignal) {
  let vector:number[]|undefined
  if(key) {
    const controller=new AbortController()
    const abort=()=>controller.abort()
    const timer=setTimeout(abort,1700)
    signal.addEventListener('abort',abort,{once:true})
    try { vector=await embedQuery(key,question,controller.signal) }
    catch { /* The same lexical and conversational retrieval works offline. */ }
    finally { clearTimeout(timer); signal.removeEventListener('abort',abort) }
  }
  return rank(question,memory,vector)
}
