import test from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../worker/engine.ts'
import { parseResult, unknownReply } from '../src/radio/protocol.ts'
import { emptyMemory, remember, validMemory, summarize, focusIds, replyLanguage, memoryTurns } from '../src/radio/conversation.ts'
import { findCard } from '../src/radio/knowledge.ts'

const keys = { RADIO_ENABLED:'true', GROQ_API_KEY:'a', OPENROUTER_API_KEY:'b', GEMINI_API_KEY:'c' }
const signal = new AbortController().signal
const completion = value => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] })
const answer = { type:'answer', text:'Mohammed packaged CodeGen for AWS Lambda.', cards:['skill:docker'] }

test('small talk and clarifying questions keep the model’s own words', () => {
  const chat = { type:'chat', text:'I’m doing well, thanks! Want to explore his AI work or his experience?', cards:[] }
  assert.deepEqual(parseResult(chat), chat)
  const clarify = { type:'clarify', text:'Do you mean his 2024 internship or the 2026 one?', cards:[] }
  assert.deepEqual(parseResult(clarify), clarify)
  assert.deepEqual(parseResult({ type:'unknown', text:'', cards:[] }), { type:'unknown', text:unknownReply, cards:[] })
})

test('chat and clarify cannot carry facts or citations', () => {
  for (const bad of [
    { type:'chat', text:'Thanks! He has 11 projects.', cards:[] },             // a figure without evidence
    { type:'chat', text:'Sure, it reached 97% accuracy.', cards:[] },          // a figure the portfolio never states
    { type:'chat', text:'Hello!', cards:['profile'] },                         // citations belong to answers
    { type:'clarify', text:'Which project do you mean.', cards:[] },           // must be a question
    { type:'clarify', text:'Do you mean the one with 9 million rows?', cards:[] },
    { type:'unknown', text:'', cards:['profile'] },
    { type:'answer', text:'Mohammed is great.', cards:[] },                    // an answer needs evidence
    { type:'maybe', text:'Hi', cards:[] },
    { text:'unsupported', cards:[] },                                          // old shape, ambiguous
  ]) assert.equal(parseResult(bad), undefined, JSON.stringify(bad))
  // "3D", "3-D" and "YOLOv8" are names, not claims.
  assert.ok(parseResult({ type:'answer', text:'Qalb shows a 3D heart in the browser.', cards:['project:qalb'] }))
  assert.ok(parseResult({ type:'answer', text:'Qalb shows a 3‑D heart in the browser.', cards:['project:qalb'] }))
})

test('casual replies may name a project or repeat a figure the portfolio states (phase 3)', () => {
  // Phase 2 rejected these. Naming a project is conversation, not a claim; a figure is allowed only
  // if the portfolio states it somewhere, so chat still cannot invent one.
  for (const ok of [
    { type:'chat', text:'Thanks! Happy to tell you more about Qalb.', cards:[] },
    { type:'chat', text:'Sure, ask me about any of his projects from 2024 to 2026.', cards:[] },
    { type:'chat', text:'Merci ! Vous voulez en savoir plus sur Nouba ?', cards:[] },
  ]) assert.ok(parseResult(ok), JSON.stringify(ok))
  // A bare project slug is repaired to its card instead of discarding a correct answer.
  assert.deepEqual(parseResult({ type:'answer', text:'Fasl answers questions about Moroccan law.', cards:['fasl'] })?.cards, ['project:fasl'])
  assert.equal(parseResult({ type:'answer', text:'x', cards:['not-a-project'] }), undefined)
})

test('an English question rejects a reply in Arabic script and tries the next provider', async () => {
  const seen = []
  const result = await generate(keys, 'What model did he use?', signal, async (url, init) => {
    seen.push(new URL(url).hostname)
    if (seen.length === 1) return completion({ type:'answer', text:'محمد استعمل نموذج PyTorch فـ Qalb اللي نقلو للمتصفح.', cards:['stack:qalb'] })
    return completion({ type:'answer', text:'Qalb uses a PyTorch model that runs in the browser.', cards:['stack:qalb'] })
  })
  assert.equal(seen.length, 2)
  assert.match(result.text, /^Qalb uses/)
})

test('the prompt names the reply language and only shows Darija guidance for Darija', async () => {
  const prompts = []
  const capture = async (_, init) => { prompts.push(JSON.parse(init.body).messages[0].content); return completion(answer) }
  await generate({ ...keys, OPENROUTER_API_KEY:'', GEMINI_API_KEY:'' }, 'Where did he use Docker?', signal, capture)
  await generate({ ...keys, OPENROUTER_API_KEY:'', GEMINI_API_KEY:'' }, 'فين استعمل Docker؟', signal, capture)
  assert.match(prompts[0], /Reply language: English\./)
  assert.doesNotMatch(prompts[0], /محمد خدم/)
  assert.match(prompts[1], /Reply language: Moroccan Darija\./)
  assert.match(prompts[1], /محمد خدم/)
  assert.doesNotMatch(prompts[0], /return \{"text":"","cards":\[\]\}/)
})

test('the model sees earlier replies and what the conversation is about', async () => {
  let content
  const memory = remember(emptyMemory, 'His last experience?', ['role:data'],
    'Mohammed worked as a Data Scientist intern at Dislog Group from February to July 2026, building a sales warehouse.', 'answer')
  await generate({ ...keys, OPENROUTER_API_KEY:'', GEMINI_API_KEY:'' }, 'Can I see that project?', signal,
    async (_, init) => { content = JSON.parse(init.body).messages[1].content; return completion(answer) }, undefined, memory)
  const sent = JSON.parse(content)
  assert.equal(sent.current, 'Can I see that project?')
  assert.match(sent.conversation[0].reply, /Data Scientist intern at Dislog/)
  assert.deepEqual(sent.conversation[0].cards, ['role:data'])
  assert.deepEqual(sent.in_focus, ['role:data'])
})

test('memory keeps four turns with short reply summaries and stays backward compatible', () => {
  let m = emptyMemory
  for (let i = 0; i < 6; i++) m = remember(m, 'Question ' + i, ['result:qalb'], 'A reply. '.repeat(40), 'answer')
  assert.equal(m.recent.length, memoryTurns)
  assert.equal(m.recent[0].question, 'Question 2')
  assert.ok(m.recent.every(t => t.answer.length <= 160))
  assert.ok(validMemory(m))
  assert.deepEqual(focusIds(remember(m, 'stack?', ['stack:nouba', 'skill:docker'])), ['project:nouba', 'skill:docker', 'project:qalb'])
  // Memory sent by the current site (question + cards only) is still accepted.
  assert.ok(validMemory({ recent:[{ question:'Vision', cards:['project:qalb'] }], seen:['qalb'] }))
  assert.ok(!validMemory({ recent:[{ question:'x', cards:[], answer:'y'.repeat(161) }], seen:[] }))
  assert.ok(!validMemory({ recent:[{ question:'x', cards:[], type:'secret' }], seen:[] }))
  assert.ok(!validMemory({ recent:[{ question:'x', cards:[], note:'extra' }], seen:[] }))
  assert.equal(summarize('Short reply.'), 'Short reply.')
  const long = summarize('First sentence is here and it is long enough to keep. ' + 'Second sentence goes on. '.repeat(10))
  assert.ok(long.length <= 160 && long.endsWith('goes on.'), long)   // whole sentences only
})

test('short follow-ups keep the language of the conversation', () => {
  const fr = remember(emptyMemory, 'Quelle est sa dernière expérience ?', ['role:data'])
  assert.equal(replyLanguage('ok', fr), 'fr')
  assert.equal(replyLanguage('What framework did he use?', fr), 'en')
  assert.equal(replyLanguage('wach kayn dashboard?', fr), 'ma')
  assert.equal(replyLanguage('ok', emptyMemory), 'en')
})

test('replies in the wrong script or with stray scripts are rejected', () => {
  const darija = { type:'answer', text:'محمد خدم على Customer Lifetime Value فالستاج ديالو ف Dislog Group.', cards:['project:customer-lifetime-value'] }
  assert.ok(parseResult(darija, 'ma'))
  assert.ok(parseResult({ ...darija, text:'محمد استعمل Python, SQL Server, XGBoost, K-Means و Power BI.', cards:['stack:customer-lifetime-value'] }, 'ma'))
  assert.equal(parseResult({ ...darija, text:'Mohammed dar dashboard views b Power BI f market analysis.' }, 'ma'), undefined)
  assert.equal(parseResult({ ...darija, text:'محمد خدم على المبيعات 特征 والزبناء.' }, 'ma'), undefined)
})

test('like Fasl, a sentence with an unsupported figure is removed, not the whole reply', async () => {
  const card = findCard('result:qalb').text
  const real = card.match(/\d+(?:\.\d+)?%?/)?.[0]
  assert.ok(real, 'the Qalb result card states a figure')
  const out = parseResult({ type:'answer', text:`Qalb was checked carefully. It reached ${real} in the evaluation. It also reached 99.9% on another test.`, cards:['result:qalb'] })
  assert.ok(out)
  assert.ok(!out.text.includes('99.9'), out.text)
  assert.ok(out.text.includes(real))
  // Mostly invented: rejected.
  assert.equal(parseResult({ type:'answer', text:'It scored 91%. It used 77 GPUs. Qalb is nice.', cards:['result:qalb'] }), undefined)
  // Figures from the reviewed profile count (0.906 is Qalb's mean average precision there, not on a card).
  assert.ok(parseResult({ type:'answer', text:'Its mean average precision was 0.906.', cards:['result:qalb'] }))
  // Known limit: a real figure used in the wrong sentence passes ("40" is the lines of JavaScript, not GPUs).
  // Matching numbers stops invented figures; it cannot prove a sentence is right.
  assert.ok(parseResult({ type:'answer', text:'It used 40 GPUs.', cards:['result:qalb'] }))

})

test('the browser fallback answers from the resolved subject, but never covers a refusal', async () => {
  const { contextualFallback, remember, emptyMemory } = await import('../src/radio/conversation.ts')
  const m = remember(emptyMemory, 'Tell me about Nouba', ['project:nouba'], 'x', 'answer')
  assert.deepEqual(contextualFallback('what stack does it use?', m)?.cards, ['stack:nouba'])
  assert.equal(contextualFallback('what is its license?', m, true), undefined)
  assert.equal(contextualFallback('Is he married?', emptyMemory), undefined)
})

test('Darija prefixes may attach to technical words; broken tokens may not', () => {
  const ok = parseResult({ type:'answer', text:'خدم ب SQL Server ودار تحليل وK-Means باش يقسم الزبناء، ودار الschema.', cards:['project:customer-lifetime-value'] }, 'ma')
  assert.ok(ok)
  assert.equal(parseResult({ type:'answer', text:'محمد بنى تطبيقQLB ديال القلب.', cards:['project:qalb'] }, 'ma'), undefined)
  assert.equal(parseResult({ type:'answer', text:'محمد بنى Qalbديال القلب.', cards:['project:qalb'] }, 'ma'), undefined)
})
