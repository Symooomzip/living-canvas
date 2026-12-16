import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import { cards, factSheet, findCard } from '../src/radio/knowledge.ts'
import { projects } from '../src/data.ts'

test('each project has three independently citable cards and a local ticket', () => {
  assert.equal(projects.length, 11)
  for (const p of projects) {
    const slug = p.repo || 'customer-lifetime-value'
    for (const kind of ['project','result','stack']) {
      assert.equal(findCard(kind + ':' + slug)?.link, '#projects/' + slug)
    }
  }
  assert.equal(findCard('project:unknown'), undefined)
})
test('offline skill references resolve to real destinations', () => {
  const guide = readFileSync(new URL('../src/radio/portfolio.ts', import.meta.url), 'utf8')
  const ids = [...guide.matchAll(/'(skill:[a-z-]+)'/g)].map(m => m[1])
  assert.equal(new Set(ids).size, 12)
  for (const id of ids) assert.match(findCard(id).link, /^#(projects\/|experience\/software$)/)
})
test('preserve evaluation conditions and exclude disputed scores', () => {
  assert.match(findCard('result:ask-the-warehouse').text, /71 out of 80.*hint.*retry.*lenient.*73/)
  assert.match(findCard('result:customer-lifetime-value').text, /0\.81 ROC-AUC/)
  assert.doesNotMatch(factSheet, /mAP50|0\.812|https?:\/\/|\.webp|\.pdf/i)
  assert.match(findCard('result:fasl').text, /first configuration.*30 of 34/)
})
test('credential types and coverage', () => {
  const group = prefix => cards.filter(c => c.id.startsWith(prefix + ':'))
  assert.equal(group('role').length, 3)
  assert.equal(group('credential').length, 5)
  assert.equal(group('skill').length, 12)
  for (const code of ['DO101','DO180'])
    assert.match(group('credential').find(c => c.text.includes(code)).text, /Course attendance/)
  for (const id of ['profile','education','languages','contact','cv']) assert.ok(findCard(id))
})
