import { projects } from '../data.ts'
import { findCard } from './knowledge.ts'
import { replyTypes, type RadioResult, type ReplyType } from './protocol.ts'
import { dislogSummary } from './dislog.ts'
import { canonical } from './text.ts'
import { resolve, clarifyText, cardsOf, type Resolution } from './resolver.ts'
export { canonical }

// What the radio remembers between questions. Sent to the Worker with each question.
// recent: the last four turns, each with a short summary of the radio's own reply.
// seen:   projects already shown, most recent first (for "another one").
export type Exchange = { question:string; cards:string[]; answer?:string; type?:ReplyType }
export type Memory = { recent: Exchange[]; seen:string[] }
export const emptyMemory: Memory = {recent:[],seen:[]}
export const memoryTurns = 4
const questionLimit = 200, answerLimit = 160
export const catalog = projects.map(p=>({slug:p.repo || 'customer-lifetime-value',name:p.title,group:p.category}))
export function validMemory(value: unknown): value is Memory {
  if (!value || typeof value !== 'object') return false
  const m=value as Memory
  return Array.isArray(m.seen) && m.seen.length<=catalog.length &&
    m.seen.every(s=>catalog.some(p=>p.slug===s)) &&
    Array.isArray(m.recent) && m.recent.length<=memoryTurns && m.recent.every(t=>
      !!t && typeof t==='object' && Object.keys(t).every(k=>['question','cards','answer','type'].includes(k)) &&
      typeof t.question==='string' && t.question.length<=300 && Array.isArray(t.cards) &&
      t.cards.length<=3 && t.cards.every((id:unknown)=>typeof id==='string' && findCard(id)) &&
      (t.answer===undefined || typeof t.answer==='string' && t.answer.length<=answerLimit) &&
      (t.type===undefined || replyTypes.includes(t.type)))
}
// Keep the first sentences of a reply, cut at a sentence end when possible.
export function summarize(text:string) {
  const clean=text.replace(/\s+/g,' ').trim()
  if(clean.length<=answerLimit) return clean
  const cut=clean.slice(0,answerLimit-1)
  const end=Math.max(...['. ','? ','! ','؟ ','。'].map(mark=>cut.lastIndexOf(mark)))
  return (end>60 ? cut.slice(0,end+1) : cut.replace(/\s+\S*$/,'')+'…').trim()
}
export function remember(memory:Memory,question:string,ids:string[],answer?:string,type?:ReplyType):Memory {
  const slugs = ids.map(id=>findCard(id)?.link).filter(link=>link?.startsWith('#projects/'))
    .map(link=>link!.slice(10))
  const turn:Exchange={question:question.slice(0,questionLimit),cards:ids}
  if(answer?.trim()) turn.answer=summarize(answer)
  if(type) turn.type=type
  return {recent:[...memory.recent,turn].slice(-memoryTurns),
    seen:[...new Set([...slugs,...memory.seen])]}
}
// Entities the conversation is about, most recent first: what the radio's replies cited.
export function focusIds(memory:Memory) {
  const ids:string[]=[]
  for(const t of [...memory.recent].reverse()) for(const id of t.cards) {
    const entity=id.replace(/^(result|stack):/,'project:')
    if(/^(project|role|skill|credential):/.test(entity) && !ids.includes(entity)) ids.push(entity)
  }
  return ids.slice(0,4)
}

// Older callers ask for project slugs only; the resolver decides.
export function focus(question:string,memory:Memory,r:Resolution=resolve(question,memory)) {
  const slugs=r.subjects.filter(id=>id.startsWith('project:')).map(id=>id.slice(8))
  return {slugs,another:r.via==='another',compare:r.via==='compare',topic:r.category}
}

const englishWords=/\b(what|whats|how|who|which|where|when|why|is|are|does|did|do|can|could|tell|show|give|the|his|he|about|more|and|project|projects|internship|you|your|me|please|thanks|thank)\b/
// Reply language for the current question. A short reply such as "ok" or "and?" keeps the previous language.
export function replyLanguage(question:string,memory:Memory) {
  const q=canonical(question)
  const own=language(q)
  if(own!=='en' || englishWords.test(q)) return own
  const previous=[...memory.recent].reverse().find(t=>canonical(t.question).split(' ').length>1)
  return previous ? language(canonical(previous.question)) : own
}
export const languageNames={en:'English',fr:'French',ar:'Modern Standard Arabic',ma:'Moroccan Darija'} as const

export function language(q:string) {
  if (/[\u0600-\u06ff]/.test(q)) return /شنو|واش|شكون|ديال|بغيت|كيفاش|عطيني|فين/.test(q)?'ma':'ar'
  if (/\b(chno|wach|fin|chkoun|chkon|dyal|dial|3tini|kifach|salam|akhor|bghit)\b/.test(q)) return 'ma'
  if (/\b(qui|quel|quelle|quels|quelles|comment|bonjour|salut|merci|ou a|un autre|une autre|projets?|son parcours|parle|travaille|etudes|montre|donne|ses|lequel|les deux|comparez|chez|fait|stages?|premier|deuxieme)\b/.test(q)) return 'fr'
  return 'en'
}

const greetings={
  en:'Hi! I’m Mohammed’s portfolio guide. Want to explore his AI projects or his experience?',
  fr:'Bonjour ! Je peux vous présenter les projets et le parcours de Mohammed. Par où commencer ?',
  ar:'أهلاً! يمكنني أن أعرّفك بمشاريع محمد وخبرته. من أين نبدأ؟',
  ma:'سلام! نقدر نوريك المشاريع ديال محمد ولا نهضر ليك على التجربة ديالو. منين نبداو؟',
}
const bios={
  en:'Mohammed Fakir is a data scientist and AI engineer based in Casablanca. He started in full-stack development and now builds data pipelines, models and the interfaces people use to work with them.',
  fr:'Mohammed Fakir est data scientist et ingénieur en IA à Casablanca. Après des débuts dans le développement full stack, il conçoit des pipelines de données, des modèles et des interfaces.',
  ar:'محمد فقير عالم بيانات ومهندس ذكاء اصطناعي في الدار البيضاء. بدأ في تطوير الويب ويعمل اليوم على بناء مسارات البيانات والنماذج وواجهات الاستخدام.',
  ma:'محمد فقير عالم بيانات ومهندس فالذكاء الاصطناعي فكازا. بدا بتطوير الويب ودابا كيبني أنظمة لمعالجة البيانات وموديلات وواجهات للاستعمال.',
}

export function shortcut(question:string,memory:Memory):RadioResult|undefined {
  const q=canonical(question), lang=replyLanguage(question,memory)
  const r=resolve(question,memory)
  // A reference nothing in the conversation can settle: ask back instead of guessing.
  if(r.ambiguous) return {type:'clarify',text:clarifyText(r.ambiguous,lang),cards:[]}
  const dislog=dislogSummary(q,r,lang)
  if(dislog) return dislog
  if (/^(hi+|hey+|hello+|gii+|yo|bonjour|salut|salam|سلام|مرحبا|اهلا|السلام عليكم)( there)?$/.test(q))
    return {type:'chat',text:greetings[lang],cards:[]}
  if (/^(who is|who s|introduce|tell me about|qui est|presente moi|chkon|chkoun|من هو|شكون)( moha[m]+ed| محمد)( fakir| فقير)?$/.test(q))
    return {type:'answer',text:bios[lang],cards:['profile']}
  const f=focus(question,memory,r)
  if(f.another && !f.slugs.length) return {type:'clarify',text:{
    en:'You’ve seen all the projects in this group. Want to compare the last two or explore another area?',
    fr:'Vous avez vu tous les projets de cette catégorie. On compare les deux derniers ?',
    ar:'عرضتُ كل مشاريع هذه الفئة. هل أقارن آخر مشروعين؟',ma:'شفتي مشاريع هاد المجال كاملين. نقارن بين آخر جوج؟'
  }[lang],cards:[]}
  if (f.another && lang==='en' && /^(another( one| project)?|next one|something else|different one)( please)?$/.test(q)) {
    const card=findCard('project:'+f.slugs[0])!
    return {type:'answer',text:card.text,cards:[card.id]}
  }
}

/** A reply from reviewed cards when the AI gave none. refused: the AI answered "unknown"; then
 *  only the old narrow cases apply, so an honest refusal is not covered by a loosely related card. */
export function contextualFallback(question:string,memory:Memory,refused=false):RadioResult|undefined {
  const r=resolve(question,memory)
  if(!refused && !r.ambiguous && r.subjects.length) {
    // Compare and lists: the main card of each (up to three). One subject: its card for this intent.
    const many=r.via==='compare' || (['category','topic','technology','company'].includes(r.via) && r.subjects.length>1)
    const ids=many ? r.subjects.slice(0,3).map(id=>cardsOf(id,'overview')[0]).filter(Boolean)
      : cardsOf(r.subjects[0],r.intent).slice(0,1)
    if(ids.length && ids.every(id=>findCard(id))) return {type:'answer',text:ids.map(id=>findCard(id)!.text).join('\n\n'),cards:ids}
  }
  const f=focus(question,memory,r)
  if(!f.slugs.length) return
  if(f.compare && f.slugs.length===2) {
    const ids=f.slugs.map(s=>'project:'+s)
    return {type:'answer',text:ids.map(id=>findCard(id)!.text).join('\n\n'),cards:ids}
  }
  if(f.another || /^(tell me more( about it)?|more details|what stack|what tools|what were the results|how did he build it|more about it)$/.test(canonical(question))){
    const id=(f.another?'project:':/stack|tools/i.test(question)?'stack:':'result:')+f.slugs[0]
    return {type:'answer',text:findCard(id)!.text,cards:[id]}
  }
}
