import { entities, findEntity, rolesByRecency, companies, profileText, type Entity } from './graph.ts'
import { canonical, mentions } from './text.ts'
import type { Memory, Exchange } from './conversation.ts'
import type { RadioResult } from './protocol.ts'
import { findCard } from './knowledge.ts'

// Conversational entity resolution: what is the current question about?
//
// It reads the question and the conversation so far and returns the graph entities the
// question is about ("subjects"), how it decided ("via"), and what the visitor wants to
// know about them ("intent"). Everything here is deterministic: no model, no network.
//
// Order of evidence, strongest first:
//  1. Names the visitor typed: a project, role, skill, certificate, company or technology.
//  2. Time words about roles: "latest job", "first internship", "before that job".
//  3. Conversation moves: compare, another one, the other one, go back, which one.
//  4. A reference to something already discussed: it, there, that project, فيه, dyalo.
//  5. Topics and categories: "computer vision", "LLMs", "dashboard".
//  6. A follow-up with no subject at all ("What were the results?"): the active subject.
// A reference that cannot be settled returns `ambiguous` so the radio can ask back.

export type Intent = 'overview' | 'stack' | 'results' | 'data' | 'demo' | 'limitations' | 'deployment' | 'model' | 'team' | 'dates' | 'contact'
export type Via = 'soft' | 'explicit' | 'company' | 'technology' | 'recency' | 'compare' | 'another' | 'other' | 'previous'
  | 'selection' | 'reference' | 'relation' | 'topic' | 'category' | 'general' | 'none'
export type Resolution = {
  subjects: string[]
  via: Via
  intent: Intent
  /** Subjects came from earlier turns rather than from the question itself. */
  carried: boolean
  /** Set when a reference has several (or no) possible subjects; holds the candidates. */
  ambiguous?: string[]
  /** Projects in a category the visitor has already seen, for "another one". */
  exhausted?: boolean
  category?: string
}

const general = new Set(['person', 'education', 'languages', 'contact', 'cv'])
const subjectTypes = new Set(['project', 'role', 'skill', 'credential'])

/** The graph entity a knowledge card belongs to: result:qalb and stack:qalb belong to project:qalb. */
export const entityOf = (cardId: string) => cardId.replace(/^(result|stack):/, 'project:')

/** Where a card's ticket leads, as an entity: a skill card describing CLV leads to project:customer-lifetime-value. */
export function cardTarget(cardId: string) {
  const link = findCard(cardId)?.link ?? ''
  return link.startsWith('#projects/') ? 'project:' + link.slice(10) : link.startsWith('#experience/') ? 'role:' + link.slice(12) : undefined
}
/** Entities an answer about these subjects may cite: the subjects and what is directly related to them. */
export function allowedFor(subjects: string[]) {
  const allowed = new Set(subjects)
  for (const id of subjects) for (const rel of findEntity(id)?.related ?? []) allowed.add(rel)
  return allowed
}
/** May this card back an answer about these subjects? A skill card describes one example
 *  project, so it only counts when that example is part of the conversation. */
export function cardFits(cardId: string, allowed: Set<string>) {
  const entity = entityOf(cardId)
  if (general.has(findEntity(entity)?.type ?? '')) return true
  if (!allowed.has(entity)) return false
  const target = cardTarget(cardId)
  return !entity.startsWith('skill:') || !target || allowed.has(target)
}

/** The cards of one entity, ordered by what the visitor wants to know. */
export function cardsOf(id: string, intent: Intent) {
  if (!id.startsWith('project:')) return findCard(id) ? [id] : []
  const slug = id.slice(8)
  const order = intent === 'stack' ? ['stack', 'project', 'result']
    : ['results', 'data', 'team', 'model', 'limitations'].includes(intent) ? ['result', 'project', 'stack']
    : ['project', 'result', 'stack']
  return order.map(kind => kind + ':' + slug)
}

/** What a past turn was about: the entities its reply cited, in citation order. */
export function turnSubjects(turn: Exchange) {
  return [...new Set(turn.cards.map(entityOf))].filter(id => subjectTypes.has(findEntity(id)?.type ?? ''))
}
/** What each remembered turn was about, oldest first. The resolver's own decision for that turn
 *  wins; when it had none (an open question like "his strongest project"), the reply's first
 *  citation, which is also the ticket the visitor saw, says what the conversation moved to.
 *  Recomputed from the remembered questions, so the client stores nothing new. */
export function trail(memory: Memory): string[][] {
  return steps(memory).map(s => s.subjects)
}
type Step = { subjects: string[]; via: Via }
function steps(memory: Memory): Step[] {
  const out: Step[] = []
  memory.recent.forEach((turn, i) => {
    const before: Memory = { recent: memory.recent.slice(0, i), seen: memory.seen }
    const r = resolve(turn.question, before)
    const decided = r.ambiguous || r.via === 'general' ? [] : r.subjects.filter(id => subjectTypes.has(findEntity(id)?.type ?? ''))
    const cited = turnSubjects(turn)
    // A turn that asked back has no subject; a reply that cited none of our subjects moved on.
    if (!decided.length || (cited.length && !cited.some(id => allowedFor(decided).has(id))))
      return out.push({ subjects: cited.slice(0, 1), via: 'none' })
    // From a list ("his AI projects"), the reply's ticket is the one the visitor is now looking at.
    const listed = ['category', 'topic', 'technology'].includes(r.via)
    const first = cited.find(id => decided.includes(id))
    out.push({ subjects: listed && first ? [first, ...decided.filter(id => id !== first)] : decided, via: r.via })
  })
  return out
}
/** Subjects of the conversation, most recent first, one primary per turn. */
export function history(memory: Memory) {
  const out: string[] = []
  for (const subjects of trail(memory).reverse()) {
    const s = subjects[0]
    if (s && !out.includes(s)) out.push(s)
  }
  return out
}

const intents: [Intent, RegExp][] = [
  ['contact', /\b(contact|reach|email|e mail|mail|phone|telephone|number|whatsapp|linkedin|hire|hiring|available|availability|remote|joindre|contacter|numero|ntwasel|contactih|tawasol|nmra)\b|هاتف|رقم|نمرة|تواصل|نتاصل|نتواصل|نتصل/],
  ['team', /\b(team|teamwork|solo|alone|by himself|group project|together|collaborat\w*|co author|equipe|seul|bohdo|bo7do)\b|فريق|وحدو|بوحدو|بمفرده/],
  ['limitations', /\b(limitations?|limits?|weakness\w*|drawbacks?|downsides?|weak points?|limites?|faiblesses?)\b|حدود|عيوب|نقايص/],
  ['deployment', /\b(deploy\w*|hosted|hosting|host|runs? on|where does it run|in production|server|deploye\w*|heberge\w*)\b|منشور|مستضاف|السيرفر/],
  ['demo', /\b(demo|demos|try|test it|live|see|look at|dashboard|dashboards|screens?|screenshots?|visuals?|voir|essayer|tester|montre moi|nchof|nchouf|wrini|chof)\b|وريني|نشوف|شوف|ديمو|داشبورد|لوحة|نجرب/],
  ['stack', /\b(stack|frameworks?|tech|techs|technolog\w*|tools?|librar\w*|built with|use|used|uses|using|technos?|outils|sta3mel|sta3ml|sta3melt|khdem b)\b|استعمل|ستعمل|التقنيات|تقنيات|الادوات|ادوات|استخدم/],
  ['model', /\b(models?|architecture|network|algorithms?|how does it work|how it works|modele|algorithme)\b|نموذج|النموذج|موديل/],
  ['results', /\b(results?|scores?|scored|accura\w*|evaluat\w*|metrics?|performance|how good|good|precision|auc|iou|records?|how big|how many|outcome|impact|resultats?|performances?|natija|nata2ij)\b|النتايج|نتايج|النتيجة|نتيجة|دقة|تقييم/],
  ['data', /\b(data|dataset|donnees|sources?)\b|البيانات|المعطيات|الداتا/],
  ['dates', /\b(when|dates?|how long|duration|which year|quand|imta|fo9ach)\b|امتى|متى|فوقاش/],
]
export function intentOf(q: string): Intent {
  return intents.find(([, re]) => re.test(q))?.[0] ?? 'overview'
}

// Conversation moves (accents already removed, Arabic kept).
const compareRe = /\b(compare|comparison|versus|vs|difference|differences|differ|comparer|comparez|compare les|9arno|9aren|9arn)\b|قارن|الفرق|فرق/
const anotherRe = /\b(another|different one|next one|something else|one more|un autre|une autre|encore un|wa7d akhor|wahed akhor|chi wa7d akhor)\b|واحد اخر|مشروع اخر|واحد خور|شي واحد اخر/
const otherRe = /\b(the other( one| internship| project)?|l autre|lakhor|lokhra|l ukhra)\b|الاخر|لاخر|الاخرى|لخر/
const previousRe = /\b(previous( one| project| subject)?|go back|take me back|back to|the first one|earlier one|precedent|precedente|revenir|reviens|rje3|rj3)\b|رجع|السابق|ارجع/
const selectionRe = /\b(which one|which of them|which of the two|lequel|laquelle|lesquels|both|the two|les deux|them|ces deux|joj|bjoj|bjouj)\b|الجوج|بجوج|بيناتهم|بينهم|اي واحد|شمن واحد|انهي واحد/
const referenceRe = /\b(it|its|this|that|there|this one|that one|same|ca|cela|celui ci|celui la|ce projet|ce stage|cette|la bas|dyalo|dyalha|dyal dak|fih|fiha|3lih|3liha|hadak|hadik|hada|hadi|dak)\b|ديالو|ديالها|فيه|فيها|عليه|عليها|عنه|عنها|هذا|هذه|هاد|هادا|هاداك|داك|بيه|بيها|المرتبط|نتايجه/
// "the dashboard", "le projet": a definite noun points at what is already on the table.
const definiteRe = /\b(the|le|la|l) (dashboard|dashboards|demo|project|projet|app|application|model|modele|code|dataset|results?|internship|stage|job|company|repo|website|site|tool|data)\b/
// "the project with the heart", "le projet sur les prix": a description to search, not a reference.
const describedRe = /\b(the|le|la|l) (project|projet|app|application|tool|demo|dashboard|model|modele) (with|avec|that|which|qui|where|ou|on|sur|about|for|pour|de|du|des|li|dyal|fih)\b/
const wantsProjectRe = /\b(project|projects|projet|projets|app|application|dashboard|dashboards|demo|repo|code|screens?|mashro3|mashrou3)\b|مشروع|المشروع|البروجي|بروجي|التطبيق|داشبورد/
const wantsRoleRe = /\b(internship|internships|stage|stages|job|jobs|company|employer|role|position|entreprise|charika|stagiaire)\b|تدريب|ستاج|الشركة|شركة|وظيفة|منصب/
// A plural kind with no name: "his internships", "the certificates", "شنو المشاريع".
const kinds: [RegExp, (e: Entity) => boolean][] = [
  [/\b(internships|stages|stagat)\b|ستاجات|تداريب|التدريبات|تدريبات/, e => e.type === 'role' && e.kind === 'Internship'],
  [/\b(certificates|certifications|certificats|credentials|chahadat)\b|شهادات|الشهادات/, e => e.type === 'credential'],
  [/\b(experiences|jobs|roles|postes|emplois)\b|تجارب|الخبرات|خبرات|الوظايف/, e => e.type === 'role'],
]
const roleWordRe = /\b(experience|experiences|role|roles|job|jobs|position|work|internship|internships|stage|stages|poste|emploi|cv|khdma|career|job wise)\b|تدريب|تجربة|خبرة|ستاج|خدمة|منصب|وظيفة/
const latestRe = /\b(latest|last|most recent|newest|recent|current|dernier|derniere|plus recent|akhir|lakhra)\b|اخر|الاخير|الاخيرة|احدث/
const firstRe = /\b(first|earliest|premier|premiere|lowl|awal)\b|الاول|اول|لول/
const afterRe = /\b(after|afterwards|next|later|then|apres|ensuite|puis|mn b3d|men ba3d|mnb3d)\b|من بعد|بعد ذلك|بعدها|بعدو/
const beforeRe = /\b(previous|before|earlier|prior|precedent|avant|qbel)\b|قبل|السابق/
const sameCompanyRe = /\b(same company|meme entreprise|nafs charika|same place)\b|نفس الشركة/
// Something is being asked. "thanks, this is helpful" contains "this" but asks nothing, so it
// is a remark for the model to answer as chat, not a reference to settle.
const askingRe = /[?؟]|^(?:(?:and|so|ok|okay|et|w|mais|but) )?(?:does|did|do|is|was|are|can|could|has|have|will|would)\b|\b(what|which|how|why|where|when|who|whose|tell|show|explain|describe|give|list|more|compare|quoi|quel|quelle|quels|comment|pourquoi|ou|qui|est ce|montre|parle|explique|donne|chno|chnu|chnou|achno|kifach|kifax|wach|fin|imta|3lach|3tini|wrini|ch7al|chkoun|chmn)\b|شنو|اشنو|كيفاش|واش|فين|علاش|شحال|شكون|وريني|عطيني|ما هو|ما هي|ماذا|كيف|أين|اين|هل|لماذا|متى|من هو|قارن/
// "which project?", "quel stage ?": asks for something related to what is on the table.
const whichRe = /\b(which|what|quel|quelle|anhi|chmn|chmen)\b|انهي|اشمن|شمن|أي|اي/
// "What does he do?", "qui est-il ?": about the person, answered from his profile.
const personRe = /\b(what does (he|mohammed)( actually| really| exactly)? do|what is his (job|role|work|profession|field)|who is (he|mohammed)|que fait il|qui est il|c est qui|il fait quoi|chno kaydir|achno kaydir|chkoun huwa|chkoun howa)\b|شنو كيدير|شكون هو|من هو|ماذا يعمل|اش كيدير/
// General questions about Mohammed himself never inherit a project from earlier turns.
const aboutHimRe = /\b(does|do|can|is|are) (he|mohammed)\b|\bhis (skills|languages|education|degree|background)\b|\bwhy should\b/
export const categories: Record<string, RegExp> = {
  'Computer vision': /computer vision|image segmentation|vision par ordinateur|روية حاسوبية|الروية الحاسوبية/,
  'Full stack': /full ?stack|web app|application web/,
  'Data & BI': /data (project|analysis|analytics)|business intelligence|projet data|analyse de donnees/,
  'AI engineering': /\b(ai|llm|llms|ia|generative ai)\b|artificial intelligence|intelligence artificielle|الذكاء الاصطناعي/,
}

type Found = { ids: string[]; via: Via }
const projectsList = entities.filter(e => e.type === 'project')
const roleEntities = entities.filter(e => e.type === 'role')
const named = entities.filter(e => subjectTypes.has(e.type))

function explicit(words: string[], q: string): Found | undefined {
  // Names and aliases of projects, roles, skills and certificates.
  const ids = named.filter(e => [e.name, ...e.aliases].some(a => mentions(words, q, a))).map(e => e.id)
  if (ids.length) return { ids, via: 'explicit' }
  // Employers: "Dislog", "ديسلوگ". Narrow by the job title if the visitor gave it.
  const company = Object.entries(companies).find(([, spellings]) => spellings.some(s => mentions(words, q, s)))?.[0]
  if (company) {
    const roles = roleEntities.filter(r => r.company === company)
    const titled = roles.filter(r => {
      const title = canonical(r.name.split('·')[0]).split(' ').filter(w => w !== 'developer')
      return title.every(w => words.includes(w))
    })
    return { ids: (titled.length ? titled : roles).map(r => r.id), via: 'company' }
  }
  // Technologies in a stack or a certificate's topics: "Cloudflare", "Kubernetes".
  const using = entities.filter(e => (e.type === 'project' || e.type === 'role' || e.type === 'credential') && e.stack?.some(t => {
    const term = canonical(t)
    const head = term.split(' ')[0]
    // The first word of a multi-word tool ("Cloudflare Workers") is a name too; certificate topics are ordinary words.
    return mentions(words, q, term) || (e.type !== 'credential' && term.includes(' ') && head.length >= 6 && mentions(words, q, head))
  }))
  if (using.length) return { ids: using.map(e => e.id), via: 'technology' }
}

const internshipRe = /\b(internship|internships|stage|stages|stagiaire)\b|تدريب|ستاج|تربص/
function chronology(q: string, past: string[]): Found | undefined {
  // Time words need a role: named in the question, or the one being discussed ("and after that?").
  const onRole = findEntity(past[0] ?? '')?.type === 'role' && (afterRe.test(q) || beforeRe.test(q))
  if (!roleWordRe.test(q) && !onRole) return
  // "internship" narrows to internships; "job" or "experience" means any role.
  const roles = rolesByRecency().filter(r => !internshipRe.test(q) || r.kind === 'Internship') // newest first
  if (!roles.length) return
  if (latestRe.test(q) && !beforeRe.test(q) && !afterRe.test(q)) return { ids: [roles[0].id], via: 'recency' }
  if (firstRe.test(q) && !afterRe.test(q) && !beforeRe.test(q)) return { ids: [roles[roles.length - 1].id], via: 'recency' }
  if (afterRe.test(q) && !beforeRe.test(q)) {
    // "After that": the next role in time from the most recent role the conversation touched.
    const anchor = past.map(id => findEntity(id)!.type === 'role' ? findEntity(id)! : relatedOf(id, 'role')[0]).find(Boolean)
    const all = rolesByRecency()
    const from = anchor ? all.findIndex(r => r.id === anchor.id) : -1
    const next = from > 0 ? [...roles].reverse().find(r => all.indexOf(r) < from) : undefined
    if (next) return { ids: [next.id], via: 'recency' }
  }
  if (beforeRe.test(q)) {
    // "Before that": counted back from the most recent role the conversation touched.
    const anchor = past.map(id => findEntity(id)!.type === 'role' ? findEntity(id)! : relatedOf(id, 'role')[0]).find(Boolean)
    const pool = sameCompanyRe.test(q) && anchor ? roles.filter(r => r.company === anchor.company) : roles
    const all = rolesByRecency()
    // With nothing discussed yet, "previous" counts back from the most recent role of that kind.
    const from = anchor ? all.findIndex(r => r.id === anchor.id) : all.indexOf(roles[0])
    const before = pool.find(r => all.indexOf(r) > from && r.id !== anchor?.id)
    if (before) return { ids: [before.id], via: 'recency' }
  }
}

const relatedOf = (id: string, type: string) =>
  (findEntity(id)?.related ?? []).map(r => findEntity(r)!).filter(e => e.type === type)

function weak(words: string[], q: string): Found | undefined {
  const tagged = projectsList.filter(p => p.topics?.some(t => mentions(words, q, t)))
  if (tagged.length) return { ids: tagged.map(p => p.id), via: 'topic' }
  const category = Object.keys(categories).find(k => categories[k].test(q))
  if (category) return { ids: projectsList.filter(p => p.category === category).map(p => p.id), via: 'category' }
  const people = entities.filter(e => general.has(e.type) && ([e.name, ...e.aliases].some(a => mentions(words, q, a)) || (e.type === 'contact' && intentOf(q) === 'contact')))
  if (people.length) return { ids: people.map(e => e.id), via: 'general' }
}

/** Move from a role to its project, or from a project to its role, when the question asks for the other kind. */
function hop(subject: string, q: string, intent: Intent): { ids: string[]; ambiguous?: string[] } {
  const e = findEntity(subject)!
  const wantsProject = wantsProjectRe.test(q) || ['demo', 'results', 'data', 'limitations', 'deployment', 'model'].includes(intent)
  if (e.type === 'role') {
    const projects = relatedOf(subject, 'project')
    if (projects.length === 1) return { ids: wantsProject ? [projects[0].id, subject] : [subject, projects[0].id] }
    if (projects.length > 1 && wantsProject) return { ids: [], ambiguous: projects.map(p => p.id) }
    return { ids: [subject] }
  }
  if (e.type === 'project' && wantsRoleRe.test(q)) {
    const roles = relatedOf(subject, 'role')
    if (roles.length) return { ids: [roles[0].id, subject] }
  }
  if (e.type === 'skill') return { ids: [subject, ...e.related] }
  return { ids: [subject] }
}

export function resolve(question: string, memory: Memory): Resolution {
  const q = canonical(question)
  const words = q.split(' ')
  const intent = intentOf(q)
  const past = history(memory)
  const active = past[0]
  const lastStep = [...steps(memory)].reverse().find(s => s.subjects.length)
  const lastSubjects = lastStep?.subjects ?? []
  const done = (r: Omit<Resolution, 'intent' | 'carried'> & { carried?: boolean }): Resolution => ({ intent, carried: false, ...r })

  const strong = explicit(words, q)
  const reference = referenceRe.test(q) || (definiteRe.test(q) && !describedRe.test(q))

  // Conversation moves first: they say how to use what was named.
  if (compareRe.test(q)) {
    const pool = [...(strong?.ids ?? [])]
    for (const id of [...lastSubjects, ...past]) if (pool.length < 2 && !pool.includes(id)) pool.push(id)
    if (pool.length >= 2) return done({ subjects: pool.slice(0, Math.max(2, strong?.ids.length ?? 0)), via: 'compare', carried: !strong })
  }
  if (anotherRe.test(q) && !strong) {
    const kind = findEntity(active ?? '')?.type
    const category = Object.keys(categories).find(k => categories[k].test(q)) ?? findEntity(active ?? '')?.category
    if (kind === 'role') {
      const next = rolesByRecency().find(r => !past.includes(r.id))
      if (next) return done({ subjects: [next.id], via: 'another', carried: true })
    }
    const seen = new Set([...memory.seen.map(s => 'project:' + s), ...past])
    const next = projectsList.find(p => !seen.has(p.id) && (!category || p.category === category))
    return next ? done({ subjects: [next.id], via: 'another', carried: true, category })
      : done({ subjects: [], via: 'another', exhausted: true, carried: true, category })
  }
  if (strong && strong.ids.every(id => findEntity(id)!.type === 'skill')) {
    // "a project with SQL and AI": the projects that use the tool AND match the other words.
    const names = strong.ids.map(id => canonical(findEntity(id)!.name))
    const uses = projectsList.filter(p => strong.ids.some(id => p.related.includes(id)) || p.topics?.some(t => names.includes(canonical(t))))
    const other = (p: Entity) => p.topics?.some(t => !names.includes(canonical(t)) && mentions(words, q, t))
    const category = Object.keys(categories).find(k => categories[k].test(q))
    const both = uses.filter(p => other(p) || (category && p.category === category))
    if (both.length) return done({ subjects: [...both.map(p => p.id), ...strong.ids], via: 'technology' })
  }
  if (!strong && personRe.test(q)) return done({ subjects: ['profile'], via: 'general' })
  // "after his first internship": count in time from the role that was named.
  if (strong?.ids.length === 1 && findEntity(strong.ids[0])!.type === 'role' && (afterRe.test(q) || beforeRe.test(q))) {
    // The kind word ("internship") describes the named role, not the one asked for.
    const plain = q.replace(new RegExp(firstRe.source, 'g'), ' ').replace(new RegExp(latestRe.source, 'g'), ' ').replace(new RegExp(internshipRe.source, 'g'), 'job')
    const moved = chronology(plain, [strong.ids[0], ...past])
    if (moved && moved.ids[0] !== strong.ids[0]) return done({ subjects: moved.ids, via: 'recency' })
  }
  if (strong) {
    // "Show me the data science project": a role named with a project word leads to its project.
    if (strong.ids.length === 1 && findEntity(strong.ids[0])!.type === 'role' && wantsProjectRe.test(q)) {
      const moved = hop(strong.ids[0], q, intent)
      if (moved.ambiguous) return done({ subjects: [], via: 'relation', ambiguous: moved.ambiguous })
      return done({ subjects: moved.ids, via: 'relation' })
    }
    return done({ subjects: strong.ids, via: strong.via })
  }
  const time = chronology(q, past)
  if (time) return done({ subjects: time.ids, via: 'recency' })

  if (otherRe.test(q) && active) {
    const e = findEntity(active)!
    const sameKind = lastSubjects.filter(id => id !== active && findEntity(id)!.type === e.type)
    const colleagues = e.type === 'role' ? roleEntities.filter(r => r.company === e.company && r.id !== active).map(r => r.id) : []
    const pool = sameKind.length ? sameKind : colleagues.length ? colleagues : past.slice(1, 2)
    if (pool.length === 1) return done({ subjects: pool, via: 'other', carried: true })
  }
  if (previousRe.test(q) && past.length > 1) return done({ subjects: [past[1]], via: 'previous', carried: true })

  const kind = kinds.find(([re]) => re.test(q))
  if (kind && !/\b(which|lequel|laquelle)\b/.test(q)) {
    const list = entities.filter(kind[1])
    return done({ subjects: (list[0]?.type === 'role' ? rolesByRecency().filter(kind[1]) : list).map(e => e.id), via: 'category' })
  }
  const found = weak(words, q)
  if (lastSubjects.length >= 2 && selectionRe.test(q)) {
    // Choose among what was just listed: by a name or topic first, else by the words the question
    // shares with each candidate's reviewed profile ("which one uses satellite pictures?").
    const pool = lastSubjects.filter(id => findEntity(id)!.type === findEntity(lastSubjects[0])!.type)
    let narrowed = found ? pool.filter(id => found.ids.includes(id)) : []
    if (!narrowed.length) narrowed = bestDescribed(words, pool)
    return done({ subjects: narrowed.length ? narrowed : lastSubjects, via: 'selection', carried: true })
  }
  const followUp = !aboutHimRe.test(q) || reference
  const asking = /[?؟]/.test(question) || askingRe.test(q) || intent !== 'overview'
  // "in which project?" after a skill or a role: move to what it is related to.
  if (active && !found && whichRe.test(q) && (wantsProjectRe.test(q) || wantsRoleRe.test(q)) && findEntity(active)!.type !== 'project') {
    const e = findEntity(active)!
    const kind = wantsProjectRe.test(q) ? 'project' : 'role'
    const targets = e.type === kind ? [active] : relatedOf(active, kind).map(x => x.id)
    if (targets.length) return done({ subjects: [...targets, active], via: 'relation', carried: true })
  }
  if (reference && followUp && asking) {
    if (!active) return done({ subjects: [], via: 'reference', ambiguous: [] })
    // "it" after a turn that discussed two projects equally: ask which one.
    const peers = lastSubjects.filter(id => findEntity(id)!.type === findEntity(lastSubjects[0])!.type)
    const plural = lastStep && ['compare', 'explicit', 'selection'].includes(lastStep.via)
    if (plural && peers.length >= 2 && findEntity(peers[0])!.type === 'project' && !/\b(they|them|both|those)\b/.test(q))
      return done({ subjects: [], via: 'reference', ambiguous: peers, carried: true })
    const moved = hop(active, q, intent)
    if (moved.ambiguous) return done({ subjects: [], via: 'relation', ambiguous: moved.ambiguous, carried: true })
    return done({ subjects: moved.ids, via: moved.ids[0] === active ? 'reference' : 'relation', carried: true })
  }
  if (found && found.via !== 'general') return done({ subjects: found.ids, via: found.via, category: found.via === 'category' ? Object.keys(categories).find(k => categories[k].test(q)) : undefined })
  if (active && intent !== 'overview' && intent !== 'contact' && followUp) {
    const moved = hop(active, q, intent)
    if (moved.ambiguous) return done({ subjects: [], via: 'relation', ambiguous: moved.ambiguous, carried: true })
    return done({ subjects: moved.ids, via: moved.ids[0] === active ? 'reference' : 'relation', carried: true })
  }
  if (found) return done({ subjects: found.ids, via: 'general' })
  // Soft carry: a question that names nothing and is not about Mohammed himself probably continues
  // the conversation. Keep the active subject as a hypothesis: the model also gets the open search
  // results and decides, and the subject check does not reject an answer about something else.
  if (active && asking && !aboutHimRe.test(q)) {
    const moved = hop(active, q, intent)
    if (!moved.ambiguous) return done({ subjects: moved.ids, via: 'soft', carried: true })
  }
  return done({ subjects: [], via: 'none' })
}

// Words too common to tell two projects apart.
const common = new Set('the and for with that this which one what does did uses used use using his him has have from into about more than its are was were can could would will lequel laquelle lesquels qui que quoi avec pour dans des les une est sont fait utilise wach chno fih dyal'.split(' '))
const stem = (w: string) => w.length > 4 ? w.replace(/(ing|ies|es|s|ed)$/, '') : w
/** The candidate whose reviewed profile shares the most distinctive words with the question, if one clearly wins. */
function bestDescribed(words: string[], pool: string[]) {
  const asked = [...new Set(words.filter(w => w.length > 3 && !common.has(w)).map(stem))]
  if (!asked.length) return []
  const scores = pool.map(id => {
    const text = new Set(canonical(profileText(findEntity(id)!)).split(' ').map(stem))
    return { id, score: asked.filter(w => text.has(w)).length }
  }).sort((a, b) => b.score - a.score)
  return scores[0].score > 0 && scores[0].score > (scores[1]?.score ?? 0) ? [scores[0].id] : []
}

/** A short label for an entity in a clarifying question: "Qalb", "Data Scientist (2026)". */
export function label(id: string) {
  const e = findEntity(id)!
  return e.type === 'role' ? `${e.name.split(' · ')[0]} (${e.start!.slice(0, 4)})` : e.name
}
const or = { en: ' or ', fr: ' ou ', ar: ' أو ', ma: ' ولا ' }
export function clarifyText(candidates: string[], lang: 'en' | 'fr' | 'ar' | 'ma') {
  const names = (candidates.length ? candidates : projectsList.slice(0, 3).map(p => p.id)).slice(0, 3).map(label)
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + or[lang] + names[names.length - 1] : names[0]
  if (candidates.length) return {
    en: `Do you mean ${list}?`, fr: `Vous parlez de ${list} ?`, ar: `هل تقصد ${list} ؟`, ma: `واش كتقصد ${list} ؟`,
  }[lang]
  return {
    en: `Which project do you mean? For example ${list}?`, fr: `De quel projet parlez-vous ? Par exemple ${list} ?`,
    ar: `عن أي مشروع تسأل؟ مثلاً ${list} ؟`, ma: `على أنهي مشروع كتسول؟ بحال ${list} ؟`,
  }[lang]
}
/** Check that an answer is about the resolved subject, and put the subject's card first so the
 *  navigation ticket leads to it. Returns undefined when the citations point elsewhere. */
export function onSubject(result: RadioResult, r: Resolution): RadioResult | undefined {
  if (result.type !== 'answer' || !r.subjects.length || r.via === 'general') return result
  // A soft carry is only a guess: keep any answer, but still put the subject's card first.
  if (r.via === 'soft') {
    const order = (id: string) => r.subjects.includes(entityOf(id)) ? 0 : 1
    return { ...result, cards: [...result.cards].sort((a, b) => order(a) - order(b)) }
  }
  const allowed = allowedFor(r.subjects)
  const cited = result.cards.map(entityOf)
  if (!result.cards.every(id => cardFits(id, allowed))) return
  if (!cited.some(id => r.subjects.includes(id))) return
  if (r.via === 'compare' && !r.subjects.slice(0, 2).every(id => cited.includes(id))) return
  const order = (id: string) => { const i = r.subjects.indexOf(entityOf(id)); return i < 0 ? r.subjects.length : i }
  return { ...result, cards: [...result.cards].sort((a, b) => order(a) - order(b)) }
}
export type { Entity }
