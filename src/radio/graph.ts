import { projects, email } from '../data.ts'
import roles from '../roles.json' with { type: 'json' }
import credentials from '../credentials.json' with { type: 'json' }
import skills from '../skills.json' with { type: 'json' }
import facts from './facts.json' with { type: 'json' }
import profiles from './profiles.json' with { type: 'json' }
import { canonical } from './text.ts'

// MF. RADIO portfolio graph (phase 1 of the audit plan).
// One entry per thing a visitor can ask about, with explicit relations
// (role ↔ project, skill → where it was used) and reviewed facts per project.
// Built from the same files the site renders, so the site and the radio cannot disagree.
// Not used by the radio yet: knowledge.ts still feeds the live pipeline.

export type EntityType = 'person' | 'project' | 'role' | 'skill' | 'credential' | 'education' | 'languages' | 'contact' | 'cv'
export type Credit = 'solo' | 'team' | 'unstated'
export type Entity = Readonly<{
  id: string
  type: EntityType
  name: string
  aliases: readonly string[]
  summary: string
  /** Labelled facts in reading order. Plain text only: no URLs or file paths. */
  facts: readonly (readonly [label: string, text: string])[]
  related: readonly string[]
  /** Local navigation target in the portfolio. Never sent to a model. */
  destination: string
  /** Public demo URL, if any. Never sent to a model. */
  demo?: string
  credit?: Credit
  /** Project category, e.g. "AI engineering". */
  category?: string
  /** Employer and kind of role ("Internship", "Remote"), for roles. */
  company?: string
  kind?: string
  /** Technologies (projects, roles) or topics covered (credentials). */
  stack?: readonly string[]
  /** Subject tags, not unique, e.g. "computer vision". */
  topics?: readonly string[]
  /** YYYY-MM, for roles. */
  start?: string
  end?: string
  sources: readonly string[]
}>

type Profile = {
  aliases: string[]; context?: string; credit: { kind: string; detail: string; coAuthors?: string[] }
  highlights?: string; architecture?: string; data?: string; evaluation?: string[]; unverified?: string[]
  limitations?: string[]; deployment?: string; languages?: string; topics?: string[]; source: string
}
type RoleProfile = { aliases: string[]; projects: string[]; note?: string }
const projectProfiles = profiles.projects as Record<string, Profile>
const roleProfiles = profiles.roles as Record<string, RoleProfile>

const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const thirdPerson = (copy: string) =>
  copy.replace(/^I use /, 'Mohammed uses ').replace(/^I /, 'Mohammed ').replace(/\bmy\b/g, 'his')
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function period(dates: string) {
  // "Apr – Jul 2024" or "Aug 2024 – Jun 2025" → { start: "2024-04", end: "2024-07" }
  const m = dates.match(/^([A-Z][a-z]{2})(?: (\d{4}))? – ([A-Z][a-z]{2}) (\d{4})$/)
  if (!m || !months.includes(m[1]) || !months.includes(m[3])) throw new Error('Unreadable role dates: ' + dates)
  const mm = (name: string) => String(months.indexOf(name) + 1).padStart(2, '0')
  return { start: (m[2] ?? m[4]) + '-' + mm(m[1]), end: m[4] + '-' + mm(m[3]) }
}

type Draft = { -readonly [K in keyof Entity]: Entity[K] } & { related: string[] }
const drafts = new Map<string, Draft>()
function add(entity: Omit<Draft, 'related'> & { related?: string[] }) {
  if (!/^[a-z0-9:-]+$/.test(entity.id) || drafts.has(entity.id)) throw new Error('Invalid graph entity ' + entity.id)
  drafts.set(entity.id, { ...entity, related: entity.related ?? [] })
}
function link(a: string, b: string) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const d = drafts.get(x)
    if (!d || !drafts.has(y)) throw new Error(`Graph relation to a missing entity: ${x} → ${y}`)
    if (!d.related.includes(y)) d.related.push(y)
  }
}

// Projects
const slugs = projects.map(p => p.repo || 'customer-lifetime-value')
for (const extra of Object.keys(projectProfiles)) if (!slugs.includes(extra)) throw new Error('Profile for unknown project ' + extra)
for (const p of projects) {
  const slug = p.repo || 'customer-lifetime-value'
  const profile = projectProfiles[slug]
  if (!profile) throw new Error('Review a graph profile for ' + slug)
  const highlights = profile.highlights ?? (facts.projects as Record<string, string>)[slug]
  const list = (label: string, items?: string[]) => (items?.length ? [[label, items.join(' ')] as const] : [])
  add({
    id: 'project:' + slug, type: 'project', name: p.title, aliases: profile.aliases,
    summary: slug === 'customer-lifetime-value' ? facts.dislogIntro : p.intro,
    facts: [
      ['Category', p.category],
      ...(profile.context ? [['Context', profile.context] as const] : []),
      ['Credit', profile.credit.detail],
      ['Highlights', highlights],
      ...(profile.architecture ? [['How it works', profile.architecture] as const] : []),
      ...(profile.data ? [['Data', profile.data] as const] : []),
      ...list('Evaluation', profile.evaluation),
      ...list('Not verified', profile.unverified),
      ...list('Limitations', profile.limitations),
      ...(profile.deployment ? [['Deployment', profile.deployment] as const] : []),
      ['Live demo', p.live ? 'Yes, visitors can open a live demo from the project page.' : 'No public live demo.'],
      ...(profile.languages ? [['Languages', profile.languages] as const] : []),
      ['Stack', p.stack.join(', ')],
      ['Screens in the portfolio', p.captions.join('; ')],
    ],
    destination: '#projects/' + slug, demo: p.live, credit: profile.credit.kind as Credit,
    category: p.category, stack: p.stack, topics: profile.topics ?? [],
    sources: ['data.ts', 'facts.json', profile.source],
  })
}

// Roles, with their projects
for (const r of roles) {
  const profile = roleProfiles[r.id]
  if (!profile) throw new Error('Review a graph profile for role ' + r.id)
  const { start, end } = period(r.dates)
  add({
    id: 'role:' + r.id, type: 'role', name: `${r.title} · ${r.company}`, aliases: profile.aliases,
    summary: `${r.title} at ${r.company} (${r.type}, ${r.dates}). ${thirdPerson(r.summary)}`,
    facts: [
      ['Location', r.location],
      ['Work', r.details.map(thirdPerson).join(' ')],
      ['Stack', r.stack.join(', ')],
      ...(profile.note ? [['Projects', profile.note] as const] : []),
    ],
    destination: '#experience/' + r.id, start, end, company: r.company, kind: r.type, stack: r.stack, sources: ['roles.json', 'profiles.json'],
  })
  const fromSite = r.href?.startsWith('#projects/') ? [r.href.slice(10)] : []
  if (fromSite.join() !== profile.projects.join()) throw new Error(`Role ${r.id}: roles.json and profiles.json disagree on its projects`)
  for (const slug of profile.projects) link('role:' + r.id, 'project:' + slug)
}
for (const [id] of Object.entries(roleProfiles)) if (!drafts.has('role:' + id)) throw new Error('Profile for unknown role ' + id)

// Skills, linked to where they were used
for (const s of skills) {
  const id = 'skill:' + slugify(s.name)
  add({
    id, type: 'skill', name: s.name, aliases: [s.name.toLowerCase()],
    summary: `${thirdPerson(s.copy)} ${s.highlight} ${s.caption}.`,
    facts: [['Group', s.group]], destination: s.href, sources: ['skills.json'],
  })
  const target = s.href.startsWith('#projects/') ? 'project:' + s.href.slice(10) : s.href.startsWith('#experience/') ? 'role:' + s.href.slice(12) : ''
  if (!target) throw new Error('Skill without a project or role: ' + s.name)
  link(id, target)
  // Also link every project and role whose stack lists this technology ("SQL" → "SQL Server").
  const words = canonical(s.name).split(' ')
  for (const d of drafts.values())
    if ((d.type === 'project' || d.type === 'role') && d.stack?.some(t => words.every(w => canonical(t).split(' ').includes(w))))
      link(id, d.id)
}

for (const c of credentials) {
  add({
    id: 'credential:' + slugify(c.short), type: 'credential', name: c.title, aliases: [c.short.toLowerCase()],
    summary: `${c.title}, ${c.issuer}, ${c.kind.toLowerCase()}, ${c.date}.`,
    facts: [['Topics', c.topics.join(', ')], ['Verification', c.verification ? 'Has a public verification link.' : 'No public verification link.']],
    destination: '#certifications', stack: c.topics, sources: ['credentials.json'],
  })
}

add({ id: 'profile', type: 'person', name: 'Mohammed Fakir', aliases: ['mohammed', 'mohammed fakir', 'محمد'], summary: facts.profile,
  facts: [['Focus', facts.stack]], destination: '#about', sources: ['facts.json'] })
add({ id: 'education', type: 'education', name: 'Education', aliases: ['education', 'degree', 'master', 'university', 'studied', 'study', 'school', 'diploma', 'etudes', 'diplome', 'universite', 'qra', '9ra', 'قرا', 'درس', 'دراسة', 'الجامعة', 'ماستر'], summary: facts.education,
  facts: [], destination: '/cv.pdf', sources: ['facts.json'] })
add({ id: 'languages', type: 'languages', name: 'Languages', aliases: ['languages spoken', 'languages', 'language', 'speak', 'speaks', 'english', 'arabic', 'langues', 'langue', 'parle', 'anglais', 'arabe', 'kayhder', 'kaytkalam', 'لغات', 'اللغات', 'كيهضر', 'يتكلم', 'الإنجليزية', 'الفرنسية'], summary: facts.languages,
  facts: [], destination: '#about', sources: ['facts.json'] })
add({ id: 'contact', type: 'contact', name: 'Contact', aliases: ['contact', 'hire', 'email', 'reach him', 'phone', 'joindre', 'contacter', 'ntwasel', 'تواصل', 'نتواصل'],
  summary: 'Mohammed is open to remote work. Reach him at ' + email + ' or send a message through the contact form.',
  facts: [], destination: '#contact', sources: ['data.ts'] })
add({ id: 'cv', type: 'cv', name: 'CV', aliases: ['cv', 'resume', 'résumé', 'curriculum'], summary: 'Mohammed’s CV as a PDF.',
  facts: [], destination: '/cv.pdf', sources: ['knowledge.ts'] })

// Integrity: aliases are unambiguous and model-facing text holds no links or files.
const aliasOwner = new Map<string, string>()
for (const d of drafts.values()) {
  for (const alias of d.aliases) {
    const key = alias.toLowerCase()
    const owner = aliasOwner.get(key)
    if (owner && owner !== d.id) throw new Error(`Alias "${alias}" belongs to ${owner} and ${d.id}`)
    aliasOwner.set(key, d.id)
  }
  for (const text of [d.summary, ...d.facts.map(f => f[1])])
    if (/https?:\/\/|www\.|\.(?:webp|png|jpe?g|gif|pdf)\b/i.test(text)) throw new Error('Link or file name in model-facing text of ' + d.id)
}

export const entities: readonly Entity[] = Object.freeze([...drafts.values()].map(d =>
  Object.freeze({ ...d, aliases: Object.freeze([...d.aliases]), facts: Object.freeze(d.facts), related: Object.freeze(d.related) })))
/** Spellings visitors use for each employer, e.g. Arabic forms of "Dislog". */
export const companies: Readonly<Record<string, readonly string[]>> = profiles.companies
for (const company of Object.keys(companies))
  if (!entities.some(e => e.company === company)) throw new Error('Spellings for unknown company ' + company)
const byId = new Map(entities.map(e => [e.id, e]))
export const findEntity = (id: string) => byId.get(id)
export const related = (id: string, type?: EntityType) =>
  (byId.get(id)?.related ?? []).map(r => byId.get(r)!).filter(e => !type || e.type === type)
export const rolesByRecency = () => entities.filter(e => e.type === 'role').sort((a, b) => b.end!.localeCompare(a.end!))

/** One short line per entity: what exists, for questions like "another project" or "compare". */
export function indexLine(e: Entity) {
  const fact = (label: string) => e.facts.find(f => f[0] === label)?.[1]
  const names = (ids: readonly string[]) => ids.map(id => byId.get(id)!.name).join(', ')
  switch (e.type) {
    case 'project': return `[${e.id}] ${e.name}: ${fact('Category')}; ${e.credit === 'team' ? 'team' : e.credit === 'solo' ? 'solo' : 'credit unstated'}; ${e.demo ? 'live demo' : 'no live demo'}`
    case 'role': return `[${e.id}] ${e.name}, ${e.start} to ${e.end}${e.related.some(r => r.startsWith('project:')) ? '; project: ' + names(e.related.filter(r => r.startsWith('project:'))) : ''}`
    case 'skill': return `[${e.id}] ${e.name}: used in ${names(e.related)}`
    case 'credential': return `[${e.id}] ${e.name}`
    default: return `[${e.id}] ${e.name}`
  }
}
/** Everything reviewed about one entity, for the model when it is in focus. */
export const profileText = (e: Entity) =>
  [`[${e.id}] ${e.name}`, e.summary, ...e.facts.map(([label, text]) => `${label}: ${text}`),
   ...(e.related.length ? ['Related: ' + e.related.join(', ')] : [])].join('\n')
