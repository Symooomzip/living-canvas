import { findCard } from './knowledge'
import facts from './facts.json'
import { projectOrder } from '../Collection'
import { email } from '../data'
import roles from '../roles.json'
import credentials from '../credentials.json'

export const prompts = [
  'What have you built with AI?',
  'Show me a data project',
  'How can I reach Mohammed?',
  'What’s your tech stack?',
  'Can I download your CV?',
  'Show me a computer vision project',
]

const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9+#]+/g, ' ').trim()
const has = (q: string, re: RegExp) => re.test(q)

// Carousel order: CodeGen, Fasl, CLV, Vision, Qalb, Warehouse, Nouba, Souk Pulse, MécaTrack, Sentiment, Oil Spill.
const aliases = [
  /codegen|code gen/, /fasl|moroccan law/, /churn|clv|lifetime value|segmentation/, /classroom|yolo|student behav/,
  /qalb|ecg|heart|health|medic/, /warehouse|text to sql|qwen/, /nouba|queue/, /souk|inflation|harira|prices in morocco/,
  /mecatrack|garage/, /sentiment|reddit|twitter/, /oil spill|satellite|vmunet/,
]
export const covers = [0, 1, 2, 3, 6, 7, 8, 9, 10, 5, 4]
export type Answer = { text: string; project?: number; link?: string; label?: string }

const slugOf = (i: number) => projectOrder[i].repo || 'customer-lifetime-value'
const at = (slug: string) => projectOrder.findIndex((p) => (p.repo || 'customer-lifetime-value') === slug)

// The guide speaks about Mohammed, so project write-ups are retold in the third person here.
const more: Record<string, string> = facts.projects

// The keys on the Toolkit keyboard, each with the project that proves it.
const toolkit: [RegExp, string][] = [
  [/\bpython\b/, 'skill:python'],
  [/\bpytorch\b|\btorch\b/, 'skill:pytorch'],
  [/\bpandas\b/, 'skill:pandas'],
  [/\bsql\b|sql server|\bdatabase/, 'skill:sql'],
  [/\breact\b/, 'skill:react'],
  [/\btypescript\b|\bts\b/, 'skill:typescript'],
  [/\bnode\b|node js|nodejs/, 'skill:node-js'],
  [/\bnet\b|dotnet|\bc#/, 'skill:net'],
  [/\bdocker\b|container/, 'skill:docker'],
  [/github actions|\bci\b|\bci cd\b/, 'skill:github'],
  [/\bgit\b|\bgithub\b/, 'skill:git'],
  [/power bi|powerbi|dashboard/, 'skill:power-bi'],
]

type Role = (typeof roles)[number]
const roleLine = (r: Role) => `${r.title} (${r.type.toLowerCase()}) at ${r.company}, ${r.dates}`
const year = (d: string) => d.match(/\d{4}/)?.[0]

/** Any other tool he names in a project or role stack. */
function tool(q: string): Answer | undefined {
  const words = ' ' + q + ' '
  const seen = new Map<string, { name: string; projects: number[]; roles: Role[] }>()
  const add = (name: string, project?: number, role?: Role) => {
    const key = normalize(name)
    if (key.length < 3 || !words.includes(' ' + key + ' ')) return
    const entry = seen.get(key) ?? { name, projects: [], roles: [] }
    if (project !== undefined && !entry.projects.includes(project)) entry.projects.push(project)
    if (role && !entry.roles.includes(role)) entry.roles.push(role)
    seen.set(key, entry)
  }
  projectOrder.forEach((p, i) => p.stack.forEach((s) => add(s, i)))
  roles.forEach((r) => r.stack.forEach((s) => add(s, undefined, r)))
  const found = [...seen.values()][0]
  if (!found) return
  const places = [
    ...found.roles.map((r) => (r.company === 'Freelance' ? 'his freelance work' : `his ${r.title} internship at ${r.company}`)),
    ...found.projects.map((i) => projectOrder[i].title),
  ]
  const list = places.length > 1 ? places.slice(0, -1).join(', ') + ' and ' + places[places.length - 1] : places[0]
  const text = `Yes. Mohammed has used ${found.name} in ${list}.`
  return found.projects.length
    ? { text, project: found.projects[0], link: '#projects/' + slugOf(found.projects[0]), label: 'Take me there' }
    : { text, link: '#experience', label: 'Play the career reel' }
}

export function answer(question: string, previous?: number): Answer {
  const q = normalize(question)
  const contact = { link: '#contact', label: 'Get in touch' }

  if (!q || has(q, /^(hi|hey|hello|hola|salam|salut|bonjour|good (morning|afternoon|evening)|yo)( there)?$/))
    return { text: 'Hi! I can tell you about Mohammed’s projects, experience, skills, education and certificates. Ask away, or turn the dial for ideas.' }
  if (has(q, /^(thanks?|thank you|merci|shukran|great|cool|ok|okay|nice)\b/))
    return { text: 'You’re welcome! Anything else you’d like to see?' }

  const tech = has(q, /\b(stack|technologies|tech|tools|frameworks|built with what|programming languages)\b/)
  let index = projectOrder.findIndex((p) => q.includes(normalize(p.title)))
  if (index < 0) index = aliases.findIndex((re) => re.test(q))

  if (index < 0) {
    if (has(q, /\b(salary|compensation|pay|paid|hourly|daily rate|tjm|salaire)\b/))
      return { text: 'That’s best discussed with Mohammed directly. He’s open to remote work, and you can reach him at ' + email + '.', ...contact }
    if (has(q, /\b(phone|whatsapp|call|linkedin|telephone)\b/))
      return { text: 'His LinkedIn, GitHub and WhatsApp links are in the Contact section, or you can email him at ' + email + '.', ...contact }
    if (has(q, /\b(contact|reach|email|mail|hire|hiring|available|availability|remote|relocat\w*|contacter|joindre|disponible)\b/))
      return { text: findCard('contact')!.text, ...contact }
    if (has(q, /\b(cv|resume|curriculum)\b/))
      return { text: 'Here’s Mohammed’s CV as a PDF.', link: '/cv.pdf', label: 'Download CV' }
    if (has(q, /certif\w*|\bcourses?\b|coursera|\bibm\b|red hat|redhat|openshift|kubernetes|honoris|\bbadges?\b/)) {
      const named = credentials.filter((c) => normalize(c.title + ' ' + c.issuer + ' ' + c.topics.join(' ')).split(' ').some((w) => w.length > 3 && q.split(' ').includes(w) && !/certif|course/.test(w)))
      const list = (named.length ? named : credentials).map((c) => `${c.short} (${c.issuer}, ${year(c.date)})`)
      const text = named.length
        ? 'Mohammed completed ' + list.join(' and ') + '.'
        : `Mohammed holds ${credentials.length} certificates: ` + list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] + '.'
      return { text, link: '#certifications', label: 'Open the folder' }
    }
    if (has(q, /\b(study|studied|studies|education|degree|master\w*|bachelor\w*|university|school|diploma|graduat\w*|formation|diplome|etudes)\b/))
      return { text: facts.education, link: '/cv.pdf', label: 'Download CV' }
    if (has(q, /\b(speak|speaks|spoken|french|arabic|darija|english|langues?|parle)\b/) && !tech)
      return { text: facts.languages, link: '#about', label: 'Meet Mohammed' }
    if (has(q, /\b(rag|retrieval|citations?)\b/))
      return { text: 'Fasl is the closest: it gives the model the relevant articles from ten Moroccan laws, then code checks every quote and number in the answer.', project: at('fasl'), link: '#projects/fasl', label: 'Take me there' }
    if (has(q, /\b(llms?|language models?|gpt|genai|generative|lora|fine tun\w*|finetun\w*|nlp|chatbots?|transformers?|hugging ?face)\b/))
      return { text: facts.llms, project: at('ask-the-warehouse'), link: '#projects/ask-the-warehouse', label: 'Take me there' }
    const key = toolkit.find(([re]) => re.test(q))
    if (key) {
      const { text, link } = findCard(key[1])!
      return link.startsWith('#experience') ? { text, link, label: 'Play the career reel' }
        : { text, project: at(link.slice('#projects/'.length)), link, label: 'Take me there' }
    }
    const used = tool(q)
    if (used) return used
    if (has(q, /\bdislog\b/))
      return { text: 'Mohammed did two internships at Dislog Group. In 2024, as a Full Stack Developer, he built a debt collection web app and a desktop tool that fixed driver route assignments. In 2026, as a Data Scientist, he built a sales warehouse, grouped customers and trained a churn model.', link: '#experience/software', label: 'Start with the 2024 internship' }
    if (has(q, /\b(freelance|freelancer|jersey|football)\b/))
      return { text: 'From August 2024 to June 2025 Mohammed worked remotely as a freelance full stack developer, building a football jersey store with a Next.js storefront and NestJS services.', link: '#experience', label: 'Play the career reel' }
    if (has(q, /\b(now|currently|current|latest|recent|next)\b/))
      return { text: `His most recent role was ${roleLine(roles[roles.length - 1])}. He’s open to remote work, so ask him directly about what’s next.`, ...contact }
    if (has(q, /\b(experience|internships?|work history|worked|jobs?|roles?|career|companies|company|employ\w*|experiences)\b/))
      return { text: 'Mohammed has three roles so far: ' + [...roles].reverse().map(roleLine).join('; ') + '.', link: '#experience', label: 'Play the career reel' }
    if (has(q, /\b(who|about him|about mohammed|yourself|introduce|background|summary|profile)\b/))
      return { text: facts.profile, link: '#about', label: 'Meet Mohammed' }
    if (has(q, /\b(it|its|this one|that one|tell me more|results?|more details|more)\b/)) index = previous ?? -1
    if (index < 0 && tech)
      return { text: facts.stack, link: '#toolkit', label: 'See the toolkit' }
    if (index < 0 && has(q, /\b(ai|machine learning|ml|deep learning|model|models)\b/)) index = at('ask-the-warehouse')
    if (index < 0 && has(q, /\b(data|bi|analytics|analysis)\b/)) index = at('souk-pulse')
    if (index < 0 && has(q, /\b(vision|detection|image|images|cv model)\b/)) index = at('student-behavior-detection-yolov8')
  }

  const project = projectOrder[index]
  if (!project)
    return { text: 'I don’t have that in the portfolio yet. Mohammed can answer it himself, or try asking about his projects, experience, skills or certificates.', link: '#contact', label: 'Ask Mohammed' }
  const slug = slugOf(index)
  const text = tech
    ? project.title + ' is built with ' + project.stack.join(', ') + '.'
    : has(q, /\b(more|results?|details?|how|score|scores|metrics?|accuracy)\b/)
      ? more[slug]
      : slug === 'ask-the-warehouse'
        ? 'In Ask the Warehouse, Mohammed fine-tuned a small model to turn English and French sales questions into SQL.'
        : slug === 'customer-lifetime-value' ? facts.dislogIntro : project.intro
  return { text, project: index, link: '#projects/' + slug, label: 'Take me there' }
}
