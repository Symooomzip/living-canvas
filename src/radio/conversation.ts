import { projects } from '../data.ts'
import { findCard } from './knowledge.ts'
import type { RadioResult } from './protocol.ts'
import { dislogSummary } from './dislog.ts'

export type Memory = { recent: { question:string; cards:string[] }[]; seen:string[] }
export const emptyMemory: Memory = {recent:[],seen:[]}
export const catalog = projects.map(p=>({slug:p.repo || 'customer-lifetime-value',name:p.title,group:p.category}))
export const canonical = (q:string) => q.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()
const groups: Record<string,RegExp> = {
  'Computer vision': /computer vision|image segmentation|vision par ordinateur|رؤية حاسوبية|الرؤية الحاسوبية/,
  'Full stack': /full ?stack|web app|application web/,
  'Data & BI': /data (project|analysis|analytics)|business intelligence|projet data|analyse de donnees/,
  'AI engineering': /\b(ai|llm|llms|ia|generative ai)\b|artificial intelligence|الذكاء الاصطناعي/,
}
export function validMemory(value: unknown): value is Memory {
  if (!value || typeof value !== 'object') return false
  const m=value as Memory
  return Array.isArray(m.seen) && m.seen.length<=catalog.length &&
    m.seen.every(s=>catalog.some(p=>p.slug===s)) &&
    Array.isArray(m.recent) && m.recent.length<=2 && m.recent.every(t=>
      typeof t?.question==='string' && Object.keys(t).length===2 && t.question.length<=300 && Array.isArray(t.cards) &&
      t.cards.length<=3 && t.cards.every((id:unknown)=>typeof id==='string' && findCard(id)))
}
export function remember(memory:Memory,question:string,ids:string[]):Memory {
  const slugs = ids.map(id=>findCard(id)?.link).filter(link=>link?.startsWith('#projects/'))
    .map(link=>link!.slice(10))
  return {recent:[...memory.recent,{question,cards:ids}].slice(-2),
    seen:[...new Set([...slugs,...memory.seen])]}
}

export function focus(question:string,memory:Memory) {
  const q=canonical(question)
  const named=catalog.filter(p=>q.includes(canonical(p.name))).map(p=>p.slug)
  const compare=/\b(compare|comparison|both|versus|vs|difference|comparer|comparez|entre eux)\b|قارن|الفرق/.test(q)
  const another=/\b(another|different one|next one|something else|un autre|une autre|encore un|wa7d akhor|akhor)\b|واحد اخر|مشروع اخر|واحد خور/.test(q)
  const group=Object.keys(groups).find(k=>groups[k].test(q))
  if (another && !named.length) {
    const topic=group || catalog.find(p=>p.slug===memory.seen[0])?.group
    const candidates=catalog.filter(p=>!memory.seen.includes(p.slug) && (!topic || topic===p.group))
    return {slugs:candidates.slice(0,1).map(p=>p.slug),another,compare:false,topic}
  }
  if(compare) return {slugs:[...new Set([...named,...memory.seen])].slice(0,2),another:false,compare,topic:group}
  const follow=/\b(it|its|this one|that one|that project|more about|tell me more|more details|results|what stack|what tools|how did he build|celui ci|en savoir plus|ses resultats)\b|عليه|عنه|نتائجه/.test(q)
  const slugs=named.length?named:group?catalog.filter(p=>p.group===group).map(p=>p.slug):follow?memory.seen.slice(0,1):[]
  return {slugs,another:false,compare:false,topic:group}
}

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
  const q=canonical(question), lang=language(q)
  const dislog=dislogSummary(q,memory,lang)
  if(dislog) return dislog
  if (/^(hi+|hey+|hello+|gii+|yo|bonjour|salut|salam|سلام|مرحبا|اهلا|السلام عليكم)( there)?$/.test(q))
    return {text:greetings[lang],cards:[]}
  if (/^(who is|who s|introduce|tell me about|qui est|presente moi|chkon|chkoun|من هو|شكون)( moha[m]+ed| محمد)( fakir| فقير)?$/.test(q))
    return {text:bios[lang],cards:['profile']}
  const f=focus(question,memory)
  if(f.another && !f.slugs.length) return {text:{
    en:'You’ve seen all the projects in this group. Want to compare the last two or explore another area?',
    fr:'Vous avez vu tous les projets de cette catégorie. On compare les deux derniers ?',
    ar:'عرضتُ كل مشاريع هذه الفئة. هل أقارن آخر مشروعين؟',ma:'شفتي مشاريع هاد المجال كاملين. نقارن بين آخر جوج؟'
  }[lang],cards:[]}
  if (f.another && lang==='en' && /^(another( one| project)?|next one|something else|different one)( please)?$/.test(q)) {
    const card=findCard('project:'+f.slugs[0])!
    return {text:card.text,cards:[card.id]}
  }
}

export function contextualFallback(question:string,memory:Memory):RadioResult|undefined {
  const f=focus(question,memory)
  if(!f.slugs.length) return
  if(f.compare && f.slugs.length===2) {
    const ids=f.slugs.map(s=>'project:'+s)
    return {text:ids.map(id=>findCard(id)!.text).join('\n\n'),cards:ids}
  }
  if(f.another || /^(tell me more( about it)?|more details|what stack|what tools|what were the results|how did he build it|more about it)$/.test(canonical(question))){
    const id=(f.another?'project:':/stack|tools/i.test(question)?'stack:':'result:')+f.slugs[0]
    return {text:findCard(id)!.text,cards:[id]}
  }
}
