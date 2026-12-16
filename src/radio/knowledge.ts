import { projects, email } from '../data.ts'
import roles from '../roles.json' with { type: 'json' }
import credentials from '../credentials.json' with { type: 'json' }
import skills from '../skills.json' with { type: 'json' }
import facts from './facts.json' with { type: 'json' }

// Shared by the offline guide and the Worker. No React or browser dependencies.
type Card = Readonly<{ id: string; text: string; link: string; source: string }>
const index = new Map<string, Card>()
const destinations = new Set(['#experience', '#certifications', '#about', '#contact', '#toolkit', '/cv.pdf',
  ...roles.map(r=>'#experience/'+r.id)])
function add(id: string, text: string, link: string, source: string) {
  if (!/^[a-z0-9:-]+$/.test(id) || index.has(id) || !text.trim() || !destinations.has(link))
    throw new Error('Invalid portfolio card ' + id)
  index.set(id, Object.freeze({ id, text, link, source }))
}

const details: Record<string, string> = facts.projects
for (const p of projects) {
  const slug = p.repo || 'customer-lifetime-value'
  if (!Object.prototype.hasOwnProperty.call(details, slug)) throw new Error('Review project facts for ' + slug)
  const link = '#projects/' + slug
  destinations.add(link)
  // Raw project metrics and detail fields include an unreliable historical vision score.
  const summary = slug === 'customer-lifetime-value' ? facts.dislogIntro : p.intro
  add('project:' + slug, p.title + ' — ' + summary, link, 'data.ts + facts.json')
  add('result:' + slug, p.title + ' — ' + details[slug], link, 'facts.json')
  add('stack:' + slug, p.title + ' — ' + p.stack.join(', '), link, 'data.ts')
}

function thirdPerson(copy: string) {
  return copy.replace(/^I use /, 'Mohammed uses ').replace(/^I /, 'Mohammed ').replace(/\bmy\b/g, 'his')
}
const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
for (const s of skills) {
  add('skill:' + slugify(s.name), s.name + ' — ' + thirdPerson(s.copy) + ' ' + s.highlight + ' ' + s.caption + '.', s.href, 'skills.json')
}
for (const r of roles) {
  add('role:' + r.id, `${r.title} · ${r.company} · ${r.type} · ${r.dates}. ${thirdPerson(r.summary)} ${r.stack.join(', ')}.`, '#experience/'+r.id, 'roles.json')
}
for (const c of credentials) {
  add('credential:' + slugify(c.short), `${c.title} · ${c.issuer} · ${c.kind} · ${c.date}. ${c.topics.join(', ')}.`, '#certifications', 'credentials.json')
}
add('profile', facts.profile, '#about', 'facts.json')
add('education', facts.education, '/cv.pdf', 'facts.json')
add('languages', facts.languages, '#about', 'facts.json')
add('contact', 'Mohammed is open to remote work. Reach him at ' + email + ' or send a message through the contact form.', '#contact', 'data.ts + knowledge.ts')
add('cv', 'Download Mohammed’s CV as a PDF.', '/cv.pdf', 'knowledge.ts')

export const cards = Object.freeze([...index.values()])
export const findCard = (id: string) => index.get(id)
// Only send evidence and citation IDs to a model. Keep navigation local.
export const factSheet = cards.map(c => '[' + c.id + '] ' + c.text).join('\n')

