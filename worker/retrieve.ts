import { cards, findCard } from '../src/radio/knowledge.ts'
import { canonical, type Memory } from '../src/radio/conversation.ts'
import { resolve, entityOf, allowedFor, cardFits, cardsOf, type Resolution } from '../src/radio/resolver.ts'
export { cardsOf }
import { findEntity } from '../src/radio/graph.ts'
import vectors from './vectors.json' with { type:'json' }
import { model, embedQuery, normalized } from './embedding.ts'

const rows=new Map(vectors.rows.map(row=>[row.id,row]))
const index=cards.map(card=>{
  const row=rows.get(card.id)
  const vector=row?.text===card.text && model===vectors.model ? normalized(row.vector) : undefined
  return {card,vector,words:new Set(canonical(card.id+' '+card.text).split(' '))}
})
const stop=new Set('and who how what was has with use does did his her the for this tell mohammed fakir project projects about can you les des une est ses pour dans built he she get him used which where worked have there'.split(' '))
const generalCards=new Set(['profile','education','languages','contact','cv'])

// Scored search over every card: meaning (when a query vector is available) plus shared words.
function scored(question:string,query?:number[]) {
  const q=canonical(question)
  const terms=[...new Set(q.split(' ').filter(w=>w.length>1&&!stop.has(w)))]
  return index.map(({card,vector,words})=>{
    const similarity=query && vector ? vector.reduce((sum,n,i)=>sum+n*query[i],0) : 0
    const matches=terms.filter(t=>words.has(t)).length
    let score=similarity+matches*(vector?.length ? .065 : .18)
    if(card.id.startsWith('skill:') && terms.includes(card.id.slice(6))) score+=1
    if(card.id==='education' && /stud|education|university|master|degree|etudes|قرا|درس/.test(q)) score+=2
    if(card.id==='profile' && /who|profile|introduce|about him|parcours|من هو|hire|why/.test(q)) score+=2
    if(card.id==='contact' && /contact|hire|email|remote|reach|joindre|تواصل/.test(q)) score+=2
    if(card.id.startsWith('credential:') && /certif|credential|شهاد/.test(q)) score+=1
    if(card.id.startsWith('role:') && /experience|internship|jobs|worked|stage/.test(q)) score+=1
    return {card,score}
  }).sort((a,b)=>b.score-a.score).map(r=>r.card)
}

/** Evidence for the model. With resolved subjects: their cards first, then what is directly
 *  related to them, then general cards. Cards of unrelated projects or roles are left out, so the
 *  model cannot cite a plausible but wrong project. Without subjects: the scored search. */
export function rank(question:string,memory:Memory,query?:number[],r:Resolution=resolve(question,memory)) {
  const search=scored(question,query)
  if(r.via==='soft') {
    // A guess: the subject's cards first, then the open search, so the model can see both.
    const own=r.subjects.flatMap(id=>cardsOf(id,r.intent)).map(id=>findCard(id)!).filter(Boolean)
    return [...own,...search.filter(c=>!own.includes(c))].slice(0,10)
  }
  if(!r.subjects.length || r.via==='general') {
    // Nothing specific (or only "Mohammed" himself): the scored search, general subjects first.
    const seen=new Set(memory.seen.map(s=>'project:'+s))
    const pinned=r.subjects.map(id=>findCard(id)!).filter(Boolean)
    return [...pinned,...search.filter(c=>!pinned.includes(c) && (r.via!=='another' || !seen.has(entityOf(c.id))))].slice(0,10)
  }
  const ids:string[]=[]
  const allowed=allowedFor(r.subjects)
  const add=(id:string)=>{ if(findCard(id) && !ids.includes(id) && cardFits(id,allowed)) ids.push(id) }
  const [first,...others]=r.subjects
  // For a general question, the subject's card that shares the most words with it goes first.
  const own=cardsOf(first,r.intent)
  ;(r.intent==='overview' ? [...own].sort((a,b)=>search.findIndex(c=>c.id===a)-search.findIndex(c=>c.id===b)) : own).forEach(add)
  for(const id of others) add(cardsOf(id,r.intent)[0])
  for(const id of others) cardsOf(id,r.intent).forEach(add)
  for(const id of r.subjects.slice(0,2)) for(const rel of findEntity(id)?.related ?? [])
    if(rel.startsWith('skill:') || r.subjects.length===1) add(cardsOf(rel,r.intent)[0])
  // Fill with the best general cards and anything the search ranks that belongs to an allowed entity.
  for(const c of search) {
    if(ids.length>=12) break
    if(generalCards.has(c.id) ? ids.filter(id=>generalCards.has(id)).length<2 : true) add(c.id)
  }
  return ids.slice(0,Math.max(10,r.subjects.length+2)).map(id=>findCard(id)!)
}

export async function retrieve(question:string,memory:Memory,key:string|undefined,signal:AbortSignal,r?:Resolution) {
  const resolution=r ?? resolve(question,memory)
  // Resolved questions do not need a meaning search: the evidence comes from the graph.
  if(resolution.subjects.length || !key) return rank(question,memory,undefined,resolution)
  let vector:number[]|undefined
  const controller=new AbortController()
  const abort=()=>controller.abort()
  const timer=setTimeout(abort,1700)
  signal.addEventListener('abort',abort,{once:true})
  try { vector=await embedQuery(key,question,controller.signal) }
  catch { /* The same lexical search works offline. */ }
  finally { clearTimeout(timer); signal.removeEventListener('abort',abort) }
  return rank(question,memory,vector,resolution)
}
