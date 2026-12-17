import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import {emptyMemory,remember,validMemory,shortcut,focus} from '../src/radio/conversation.ts'
import {cards,findCard} from '../src/radio/knowledge.ts'
import {rank} from '../worker/retrieve.ts'
import vectors from '../worker/vectors.json' with {type:'json'}
import {reserve, reserveSQL} from '../worker/quota.ts'
import worker from '../worker/index.ts'

const m=remember(emptyMemory,'Vision',['project:oil-spill-detection-ml'])
test('Dislog has two distinct internship tickets and no freelance or CLV ticket in its overview',()=>{
  const ids=['role:software','role:data']
  for(const q of ['شنو دار محمد فديسلوگ؟','شنو دار محمد فديسلوغ؟','What did Mohammed do at Dislog?','Quels stages chez Dislog ?']){
    const reply=shortcut(q,emptyMemory)
    assert.deepEqual(reply.cards,ids)
    assert.match(reply.text,/2024[\s\S]+2026/)
  }
  assert.equal(findCard(ids[0]).link,'#experience/software')
  assert.equal(findCard(ids[1]).link,'#experience/data')
  assert.match(findCard(ids[0]).text,/Full Stack Developer · Dislog Group/)
  assert.match(findCard('role:full-stack').text,/Freelance/)
  const history=remember(emptyMemory,'Dislog',ids)
  assert.deepEqual(shortcut('والستاج الاول؟',history).cards,[ids[0]])
  assert.deepEqual(shortcut('What about the second internship?',history).cards,[ids[1]])
  assert.deepEqual(shortcut('And the other one?',remember(history,'2026',[ids[1]])).cards,[ids[0]])
  const dev=rank('Dislog full stack tech stack',emptyMemory)
  assert.ok(dev.some(c=>c.id==='role:software'))
  assert.ok(!dev.some(c=>c.link.includes('customer-lifetime-value')||c.id==='role:data'||c.id==='role:full-stack'))
  assert.ok(!rank('Dislog Data Scientist',emptyMemory).some(c=>c.link==='#experience/software'))
})
test('fresh index, valid memory, no repeating the first ticket',()=>{
  assert.deepEqual(vectors.rows.map(({id,text})=>[id,text]),cards.map(c=>[c.id,c.text]))
  assert.ok(validMemory(m))
  assert.ok(!validMemory({...m,seen:['bogus']}))
  assert.ok(!validMemory({...m,recent:[...m.recent,...m.recent,...m.recent,...m.recent,...m.recent]}))
  const next=shortcut('another one',m)
  assert.deepEqual(next.cards,['project:student-behavior-detection-yolov8'])
  const both=remember(m,'another one',next.cards)
  assert.equal(shortcut('another one',both).cards.length,0)
  assert.equal(focus('compare them',both).slugs.length,2)
  assert.equal(rank('another one',m).some(c=>c.link==='#projects/oil-spill-detection-ml'),false)
  assert.equal(remember(both,'hi',[]).recent.length,3)
})
test('same screenshot question always maps to profile',()=>{
  for(const q of ['Who is Mohammed?', 'WHO IS MOHAMMED FAKIR','Qui est Mohammed ?', 'من هو محمد؟','شكون محمد؟'])
    assert.deepEqual(shortcut(q,m).cards,['profile'])
})
test('SQLite reservations enforce both caps, rollover and cleanup',()=>{
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../worker/migrations/0001_radio.sql',import.meta.url),'utf8'))
  const take=(hour,id)=>!!db.prepare(reserveSQL).get({'?1':Math.floor(hour/24),'?2':hour,'?3':id})
  for(let i=0;i<15;i++) assert.ok(take(1,'visitor'))
  assert.equal(take(1,'visitor'),false)
  assert.ok(take(2,'visitor'))
  for(let i=16;i<200;i++) assert.ok(take(2,String(i)))
  assert.equal(take(3,'someone-else'),false)
  assert.ok(take(24,'visitor'))
  assert.equal(db.prepare('SELECT COUNT(*) n FROM radio_usage').get().n,1)
  db.close()
})
test('fail closed before any outbound calls and keep raw IPs out of bindings',async()=>{
  const origin='https://example.com'
  const request=()=>new Request('https://radio.example.com/api/radio',{
    method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},
    body:JSON.stringify({question:'Where did he work?'})
  })
  const env={RADIO_ENABLED:'true',SITE_ORIGIN:origin,QUOTA_SECRET:'test'}
  assert.equal((await worker.fetch(request(),env)).status,503)
  let params
  const limited={...env,RADIO_DB:{prepare:()=>({bind:(...args)=>{params=args;return {first:async()=>null}}})}}
  assert.equal((await worker.fetch(request(),limited)).status,429)
  assert.doesNotMatch(JSON.stringify(params),/192\.0|Where did/)
  await assert.rejects(reserve(new Request('https://example.com'),limited))
})
