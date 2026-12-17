// Phase 3: conversational entity resolution. Deterministic: no network, no model.
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve, onSubject, trail } from '../src/radio/resolver.ts'
import { emptyMemory, remember, shortcut } from '../src/radio/conversation.ts'
import { generate } from '../worker/engine.ts'
import { rank } from '../worker/retrieve.ts'
import { sameWord, canonical } from '../src/radio/text.ts'

// A conversation: each step is [question, cards the reply cited].
const talk = steps => steps.reduce((m, [q, cards = []]) => remember(m, q, cards, 'reply', 'answer'), emptyMemory)
const subjects = (q, m = emptyMemory) => resolve(q, m).subjects
const first = (q, m) => subjects(q, m)[0]

test('names, typos, plurals and nicknames resolve to the right entity', () => {
  assert.equal(first('Tell me about Qalb'), 'project:qalb')
  assert.equal(first('tell me about mecatrak'), 'project:mecatrack-captures')
  assert.equal(first('what is the oil spil project'), 'project:oil-spill-detection-ml')
  assert.equal(first('parle-moi de MécaTrack'), 'project:mecatrack-captures')
  assert.equal(first('3tini 3la 9alb'), 'project:qalb')
  assert.ok(subjects('wat projcts did he do wit LLMs').includes('project:fasl'))
  assert.ok(!subjects('wat projcts did he do wit LLMs').includes('project:qalb'))
  // A substituted letter in a short word is a different word, not a typo.
  assert.equal(sameWord('reach', 'react'), false)
  assert.equal(sameWord('recat', 'react'), true)
})

test('Arabic with hamza matches after normalisation', () => {
  assert.equal(canonical('النتائج'), canonical('النتايج'))
  const m = talk([['Tell me about Nouba', ['project:nouba']]])
  assert.equal(resolve('وشنو كانت النتائج؟', m).intent, 'results')
  assert.equal(first('وشنو كانت النتائج؟', m), 'project:nouba')
})

test('employers in four scripts, narrowed by job title', () => {
  assert.deepEqual(subjects('What did he do at Dislog?'), ['role:software', 'role:data'])
  assert.deepEqual(subjects('شنو دار محمد فديسلوگ؟'), ['role:software', 'role:data'])
  assert.deepEqual(subjects('شنو دار فديسلوغ'), ['role:software', 'role:data'])
  assert.deepEqual(subjects('his data scientist job at Dislog'), ['role:data'])
})

test('time words pick roles by date, and "before that" walks back from the active role', () => {
  assert.equal(first("What's his latest experience?"), 'role:data')
  assert.equal(first('his first internship'), 'role:software')
  const m = talk([["What's his latest experience?", ['role:data']]])
  assert.equal(first('and before that job?', m), 'role:full-stack')
  assert.equal(first('What about his previous internship at the same company?', m), 'role:software')
  // "internship" skips the freelance job; the anchor is the latest role touched, even after other projects.
  const later = talk([["What's his latest experience?", ['role:data']], ['Tell me about Qalb', ['project:qalb']]])
  assert.equal(first('and his previous internship?', later), 'role:software')
  assert.equal(first('his latest internship', emptyMemory), 'role:data')
})

test('a follow-up with no subject carries the active one, and hops role → project when it asks about a project', () => {
  const m = talk([["What's his latest experience?", ['role:data']]])
  assert.deepEqual(subjects('Can I see the dashboard?', m).slice(0, 1), ['project:customer-lifetime-value'])
  assert.equal(first('What technologies did he use?', m), 'role:data')
  const p = talk([['Tell me about Fasl', ['project:fasl']]])
  assert.equal(first('what were the results?', p), 'project:fasl')
  assert.equal(first('ou est-il déployé ?', p), 'project:fasl')
  assert.equal(first('chno sta3mel fih?', p), 'project:fasl')
  assert.equal(resolve('chno sta3mel fih?', p).intent, 'stack')
})

test('explicit topic changes override the active subject; going back returns to it', () => {
  const m = talk([['Tell me about Qalb', ['project:qalb']], ['How accurate is it?', ['result:qalb']], ['ok what about Nouba', ['project:nouba']]])
  assert.equal(first('how does it stay in sync?', m), 'project:nouba')
  assert.equal(first('Go back to the heart one, what stack?', m), 'project:qalb')
  assert.equal(first('go back to the previous one', m), 'project:qalb')
  // A general question about him does not inherit a project.
  assert.deepEqual(subjects('Does he speak French?', m).filter(id => id.startsWith('project:')), [])
})

test('compare, another, other and "which one" use the conversation', () => {
  const m = talk([['Tell me about Nouba', ['project:nouba']], ['and MécaTrack?', ['project:mecatrack-captures']]])
  assert.deepEqual(subjects('compare them', m).sort(), ['project:mecatrack-captures', 'project:nouba'])
  const c = talk([['compare Nouba and MécaTrack', ['project:nouba', 'project:mecatrack-captures']]])
  assert.deepEqual(subjects('which one uses WebSockets?', c), ['project:nouba'])
  const d = talk([['What did he do at Dislog?', ['role:software', 'role:data']], ['the 2026 one', ['role:data']]])
  assert.equal(first('and the other one?', d), 'role:software')
  const a = talk([['Show me a computer vision project', ['project:oil-spill-detection-ml']]])
  const next = resolve('another one', { ...a, seen: ['oil-spill-detection-ml'] })
  assert.equal(next.via, 'another')
  assert.equal(next.subjects[0], 'project:student-behavior-detection-yolov8')
})

test('a list followed by "it" follows the ticket the visitor saw', () => {
  const m = talk([['Show me his strongest AI project', ['project:ask-the-warehouse', 'project:qalb']]])
  assert.equal(first('Explain it like I am a recruiter', m), 'project:ask-the-warehouse')
  const k = talk([['واش دار جوج ستاجات؟', ['role:data', 'role:software']]])
  assert.deepEqual(subjects('شنو الفرق بيناتهم؟', k).sort(), ['role:data', 'role:software'])
})

test('ambiguous references ask back instead of guessing', () => {
  assert.deepEqual(resolve('Tell me about the project', emptyMemory).ambiguous, [])
  const two = talk([['compare Qalb and Fasl', ['project:qalb', 'project:fasl']]])
  assert.deepEqual(resolve('what is its accuracy?', two).ambiguous?.sort(), ['project:fasl', 'project:qalb'])
  // Asking back is a deterministic clarify in the visitor's language, with no model call.
  const reply = shortcut('Tell me about the project', emptyMemory)
  assert.equal(reply.type, 'clarify')
  const ar = shortcut('شنو هي النتائج ديالو؟', emptyMemory)
  assert.equal(ar?.type, 'clarify')
  assert.match(ar.text, /[؀-ۿ]/)
})

test('plural kinds list every entity of that kind', () => {
  assert.ok(subjects('ما هي الشهادات التي حصل عليها؟').every(id => id.startsWith('credential:')))
  assert.deepEqual(subjects('tell me about his internships'), ['role:data', 'role:software'])
})

test('evidence comes from the subject and what it is related to, never from another project', () => {
  const m = talk([['Tell me about Nouba', ['project:nouba']]])
  const ids = rank('what stack?', m).map(c => c.id)
  assert.equal(ids[0], 'stack:nouba')
  assert.ok(ids.every(id => !/^(project|result|stack):(?!nouba)/.test(id) && !id.startsWith('role:')), ids.join(' '))
  // A skill card is evidence only when its example project is the subject.
  const sql = rank('what did he use at the latest job?', emptyMemory).map(c => c.id)
  assert.ok(!sql.includes('skill:react'))
})

test('validation keeps answers on the subject and puts its card first, so the ticket leads there', () => {
  const r = resolve('what stack?', talk([['Tell me about Nouba', ['project:nouba']]]))
  const good = { type: 'answer', text: 'x', cards: ['profile', 'stack:nouba'] }
  assert.deepEqual(onSubject(good, r).cards, ['stack:nouba', 'profile'])
  assert.equal(onSubject({ type: 'answer', text: 'x', cards: ['stack:qalb'] }, r), undefined)
  assert.equal(onSubject({ type: 'answer', text: 'x', cards: ['profile'] }, r), undefined)
  assert.deepEqual(onSubject({ type: 'chat', text: 'x', cards: [] }, r).type, 'chat')
})

test('the engine rejects an off-subject answer and moves to the next provider; ambiguity costs no call', async () => {
  const replies = [{ type: 'answer', text: 'Qalb uses PyTorch.', cards: ['stack:qalb'] }, { type: 'answer', text: 'Nouba uses WebSockets.', cards: ['profile', 'stack:nouba'] }]
  let n = 0
  const send = async () => Response.json({ choices: [{ message: { content: JSON.stringify(replies[n++]) } }] })
  const env = { RADIO_ENABLED: 'true', GROQ_API_KEY: 'k', OPENROUTER_API_KEY: 'k' }
  const m = talk([['Tell me about Nouba', ['project:nouba']]])
  const out = await generate(env, 'what stack does it use?', AbortSignal.timeout(5000), send, 5000, m)
  assert.equal(n, 2)
  assert.deepEqual(out.cards, ['stack:nouba', 'profile'])
  n = 0
  const unclear = await generate(env, 'what is its accuracy?', AbortSignal.timeout(5000), send, 5000, emptyMemory)
  assert.equal(n, 0)
  assert.equal(unclear.type, 'clarify')
})

test('the subject trail is recomputed from remembered questions, so memory format is unchanged', () => {
  const m = talk([['Tell me about Qalb', ['project:qalb']], ['what stack?', ['stack:qalb']]])
  assert.deepEqual(trail(m), [['project:qalb'], ['project:qalb']])
  assert.deepEqual(Object.keys(m.recent[0]).sort(), ['answer', 'cards', 'question', 'type'])
})

test('remarks are not references; questions are', () => {
  const q = talk([['Tell me about Qalb', ['project:qalb']]])
  assert.equal(resolve('thanks, this is helpful', emptyMemory).ambiguous, undefined)
  assert.equal(shortcut('thanks, this is helpful', emptyMemory), undefined)
  assert.deepEqual(subjects('cool, that is interesting', q), [])
  assert.equal(first('is it live?', q), 'project:qalb')
  assert.equal(first('and that one?', q), 'project:qalb')
  assert.equal(first('وما المشروع المرتبط به؟', talk([['ما هي آخر تجربة له؟', ['role:data']]])), 'project:customer-lifetime-value')
  assert.equal(first('et comment ça reste synchronisé ?', talk([['parle-moi de Nouba', ['project:nouba']]])), 'project:nouba')
})

test('"which project?" after a skill moves to the projects that use it', () => {
  const m = talk([['does he know TypeScript?', ['skill:typescript']]])
  assert.equal(first('in which project?', m), 'project:mecatrack-captures')
})

test('general cards are found in four languages', () => {
  assert.equal(first("Est-ce qu'il parle anglais ?"), 'languages')
  assert.equal(first('فين قرا؟'), 'education')
  assert.equal(first('kifach ntwasel m3ah'), 'contact')
})

test('the model receives the reviewed details of the subject, not of other projects', async () => {
  let system = ''
  const send = async (_url, init) => {
    system = JSON.parse(init.body).messages[0].content
    return Response.json({ choices: [{ message: { content: JSON.stringify({ type: 'unknown', text: '', cards: [] }) } }] })
  }
  const m = talk([['Tell me about Qalb', ['project:qalb']]])
  await generate({ RADIO_ENABLED: 'true', GROQ_API_KEY: 'k' }, 'was it a team project?', AbortSignal.timeout(5000), send, 5000, m)
  assert.match(system, /Reviewed details about Qalb/)
  assert.match(system, /describes the work as 'we'/)
  assert.doesNotMatch(system, /Reviewed details about Nouba/)
  assert.doesNotMatch(system, /^\[(project|result|stack):(?!qalb)/m)
})

test('phase 3c: descriptions, "after", the person, and a tool combined with a topic', () => {
  assert.equal(canonical('cœur'), 'coeur')
  assert.equal(first("C'est quoi le projet avec le cœur ?"), 'project:qalb')
  assert.equal(first('et ça tourne où ?', talk([["C'est quoi le projet avec le cœur ?", ['project:qalb']]])), 'project:qalb')
  // A description that names nothing known is searched, not treated as a reference.
  assert.equal(resolve('the project with the blue logo', emptyMemory).ambiguous, undefined)
  const first2024 = talk([['where did he work first?', ['role:software']]])
  assert.equal(first('and after that?', first2024), 'role:full-stack')
  assert.equal(first('what did he do after his first internship?'), 'role:full-stack')
  assert.equal(first('his previous internship'), 'role:software')
  assert.equal(first('what does he actually do?'), 'profile')
  assert.deepEqual(subjects('3tini chi projet fih SQL w AI').slice(0, 1), ['project:ask-the-warehouse'])
  // The tool alone still lists every place it was used.
  assert.ok(subjects('which projects use SQL?').includes('skill:sql'))
})

test('soft carry keeps the subject as a hypothesis, never for questions about him', async () => {
  const m = talk([['شنو هو MécaTrack؟', ['project:mecatrack-captures']]])
  const r = resolve('واش كيخدم بلا انترنت؟', m)
  assert.equal(r.via, 'soft')
  assert.equal(r.subjects[0], 'project:mecatrack-captures')
  const q = talk([['tell me about Qalb', ['project:qalb']]])
  for (const about of ['is he married?', 'does he know Rust?', 'thanks!']) assert.deepEqual(subjects(about, q), [], about)
  // The model sees the subject's cards and the open search; an answer about something else is kept.
  const ids = rank('how does the sync work?', q, undefined, resolve('how does the sync work?', q)).map(c => c.id)
  assert.equal(ids[0].endsWith(':qalb'), true)
  assert.ok(ids.some(id => !id.endsWith(':qalb')))
  const other = onSubject({ type: 'answer', text: 'x', cards: ['stack:nouba'] }, resolve('how does the sync work?', q))
  assert.deepEqual(other?.cards, ['stack:nouba'])
})

test('"which one" can choose by description', () => {
  const cv = talk([['any project with Python and computer vision?', ['project:oil-spill-detection-ml', 'project:student-behavior-detection-yolov8']]])
  assert.deepEqual(subjects('which one uses satellite pictures?', cv), ['project:oil-spill-detection-ml'])
  assert.deepEqual(subjects('which one detects people?', cv), ['project:student-behavior-detection-yolov8'])
})
