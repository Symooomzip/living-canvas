import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { entities, findEntity, related, rolesByRecency, indexLine, profileText } from '../src/radio/graph.ts'
import { projects } from '../src/data.ts'
import roles from '../src/roles.json' with { type: 'json' }

const slugOf = p => p.repo || 'customer-lifetime-value'

test('every portfolio project and role has exactly one graph entity with the site destination', () => {
  for (const p of projects) {
    const e = findEntity('project:' + slugOf(p))
    assert.ok(e, slugOf(p))
    assert.equal(e.destination, '#projects/' + slugOf(p))
    assert.equal(e.demo, p.live)
  }
  for (const r of roles) assert.equal(findEntity('role:' + r.id).destination, '#experience/' + r.id)
  assert.equal(entities.filter(e => e.type === 'project').length, projects.length)
})

test('relations are explicit, symmetric and point at real entities', () => {
  for (const e of entities) for (const r of e.related) {
    assert.ok(findEntity(r), `${e.id} → ${r}`)
    assert.ok(findEntity(r).related.includes(e.id), `${r} does not link back to ${e.id}`)
  }
  assert.deepEqual(related('role:data', 'project').map(e => e.id), ['project:customer-lifetime-value'])
  assert.deepEqual(related('role:software', 'project'), [])
  assert.deepEqual(related('role:full-stack', 'project'), [])
  assert.deepEqual(related('project:customer-lifetime-value', 'role').map(e => e.id), ['role:data'])
})

test('latest role comes from dates, not wording', () => {
  assert.deepEqual(rolesByRecency().map(e => e.id), ['role:data', 'role:full-stack', 'role:software'])
  assert.equal(findEntity('role:software').start, '2024-04')
  assert.equal(findEntity('role:full-stack').end, '2025-06')
})

test('reviewed corrections from the audit', () => {
  const sentiment = profileText(findEntity('project:big-data-bi-project'))
  assert.equal(findEntity('project:big-data-bi-project').credit, 'team')
  assert.match(sentiment, /classmate/)
  assert.doesNotMatch(sentiment, /^Highlights: Mohammed combined/m)
  assert.match(profileText(findEntity('project:qalb')), /Deployment: The site runs on Vercel.*Durable Objects.*browser/)
  assert.match(profileText(findEntity('project:qalb')), /checks the port, not the model's accuracy/)
  assert.match(profileText(findEntity('project:lora-codegen-finetuning')), /not been benchmarked/)
  assert.equal(findEntity('project:lora-codegen-finetuning').credit, 'team')
  assert.equal(findEntity('project:student-behavior-detection-yolov8').credit, 'team')
  assert.match(profileText(findEntity('project:customer-lifetime-value')), /Screens in the portfolio: Lifetime value.*Executive view/)
})

test('model-facing text holds no links, files or disputed scores', () => {
  const all = entities.map(profileText).join('\n') + entities.map(indexLine).join('\n')
  assert.doesNotMatch(all, /https?:\/\/|www\.|\.(webp|png|jpe?g|gif|pdf)\b/i)
  assert.doesNotMatch(all, /mAP50|0\.812|100(\.0)?%/)
  for (const e of entities.filter(e => e.type === 'project')) {
    assert.ok(e.sources.length >= 2, e.id)
    assert.ok(['solo', 'team', 'unstated'].includes(e.credit), e.id)
  }
})

test('aliases resolve to one entity each', () => {
  const owners = new Map()
  for (const e of entities) for (const a of e.aliases) {
    assert.ok(!owners.has(a.toLowerCase()) || owners.get(a.toLowerCase()) === e.id, a)
    owners.set(a.toLowerCase(), e.id)
  }
})

test('the index stays small enough to send with every question', () => {
  const index = entities.map(indexLine).join('\n')
  assert.ok(index.length < 2600, `index is ${index.length} characters`)
  for (const e of entities) assert.ok(profileText(e).length < 2600, `${e.id} profile is too long`)
})

test('every knowledge card belongs to a graph entity', async () => {
  const { cards } = await import('../src/radio/knowledge.ts')
  const { entityOf } = await import('../src/radio/resolver.ts')
  for (const c of cards) assert.ok(findEntity(entityOf(c.id)), c.id)
})
