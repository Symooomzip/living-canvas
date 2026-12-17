import test from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../worker/engine.ts'
import worker from '../worker/index.ts'
import { askWorker } from '../src/radio/client.ts'
import { parseResult, unknownReply } from '../src/radio/protocol.ts'

const origin = 'http://127.0.0.1:5277'
const url = 'http://127.0.0.1:8787/api/radio'
const env = { SITE_ORIGIN: origin, RADIO_ENABLED: 'true', QUOTA_SECRET:'test',
  RADIO_DB:{prepare:()=>({bind:()=>({first:async()=>({reserved:1})})})} }
const keys = { ...env, GROQ_API_KEY:'a', OPENROUTER_API_KEY:'b', GEMINI_API_KEY:'c' }
const question = 'Where did he use Docker?'
const valid = { type:'answer', text:'Mohammed packaged CodeGen for AWS Lambda.', cards:['skill:docker'] }
const completion = value => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] })
const signal = new AbortController().signal
const post = (data, from = origin) => new Request(url, {
  method:'POST', headers:{ Origin:from, 'Content-Type':'application/json' }, body: JSON.stringify(data),
})

test('Groq gets only the question and public facts and stops on success', async () => {
  const calls = []
  const result = await generate(keys, question, signal, async (url, init) => {
    calls.push({ url, redirect:init.redirect, auth:init.headers.Authorization, ...JSON.parse(init.body) })
    return completion(valid)
  })
  assert.deepEqual(result, valid)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].redirect, 'manual')
  assert.equal(calls[0].auth, 'Bearer a')
  assert.equal(calls[0].response_format.json_schema.strict, true)
  assert.match(calls[0].messages[0].content, /\[skill:docker\]/)
  assert.deepEqual(calls[0].messages[1], {role:'user',content:question})
})
test('429 → unknown citation → malformed body → native binding', async () => {
  const attempted = []
  const AI = { run:async model => { attempted.push(model); return {response:valid} } }
  const result = await generate({...keys, AI},question,signal,async (url, init) => {
    attempted.push([new URL(url).hostname, JSON.parse(init.body).model, init.headers.Authorization])
    if (attempted.length === 1) return new Response(null,{status:429})
    if (attempted.length === 2) return completion({...valid,cards:['made-up']})
    return new Response('bad json')
  })
  assert.deepEqual(attempted, [
    ['api.groq.com','openai/gpt-oss-120b','Bearer a'],
    ['openrouter.ai','nvidia/nemotron-3.5-super-vl:free','Bearer b'],
    ['generativelanguage.googleapis.com','gemini-3.5-flash-lite','Bearer c'],
    '@cf/openai/gpt-oss-20b',
  ])
  assert.deepEqual(result,valid)
})
test('OpenRouter keeps reasoning off and both price ceilings at zero', async () => {
  let body
  const result = await generate({...env, OPENROUTER_API_KEY:'b'},question,signal,async (_,init) => {
    body = JSON.parse(init.body)
    return completion(valid)
  })
  assert.deepEqual(body.reasoning,{effort:'none'})
  assert.deepEqual(body.provider.max_price,{prompt:0,completion:0})
  assert.deepEqual(result,valid)
})
test('missing keys skipped, all failures return control to local guide', async () => {
  let n=0
  const send=async()=>{ n++; throw new Error('offline') }
  for (const config of [env, {...keys,RADIO_ENABLED:'false'}, {...env,GEMINI_API_KEY:'c'}])
    assert.equal(await generate(config,question,signal,send),undefined)
  assert.equal(n,1)
})
test('a stalled request leaves time for the next provider', async () => {
  let first
  const result = await generate(keys,question,signal,async (_,init) => {
    if (first) return completion(valid)
    first = init.signal
    return new Promise(()=>{})
  },180)
  assert.ok(first.aborted)
  assert.deepEqual(result,valid)
})
test('deadline covers even an unresponsive AI binding', async () => {
  const AI = {run:()=>new Promise(()=>{})}
  assert.equal(await generate({...env,AI},question,signal,fetch,40),undefined)
})
test('unsupported questions produce one fixed reply without retries', async () => {
  let n=0
  const result=await generate(keys,question,signal,async()=>{ n++;return completion({type:'unknown',text:'',cards:[]}) })
  assert.deepEqual(result,{type:'unknown',text:unknownReply,cards:[]})
  assert.equal(n,1)
})
test('reject links, invented numbers, duplicate IDs and unexpected fields', () => {
  assert.equal(parseResult({...valid,text:'محمد بنى أداة لاكتشافunken المسارات'}),undefined)
  for(const bad of [{text:'https://example.org'},{text:'<b>Hello</b>'},{text:'Score 99%'},{cards:['contact','contact']},{link:'#about'},{text:'x'.repeat(501)}])
    assert.equal(parseResult({...valid,...bad}),undefined)
})
test('local client → real Worker handler → simulated AI → validated client result', async () => {
  const AI={run:async()=>({response:JSON.stringify(valid)})}
  const result=await askWorker(url,question,signal,async (path,init)=>{
    const request=new Request(path,init)
    request.headers.set('Origin',origin)
    request.headers.set('CF-Connecting-IP','127.0.0.1')
    return worker.fetch(request,{...env,AI})
  })
  assert.deepEqual(result,valid)
  for (const response of [new Response(null,{status:503}),Response.json({...valid,cards:['bad']})])
    assert.equal(await askWorker(url,question,signal,async()=>response),undefined)
})
test('origin, input limits and kill switch enforced before inference',async()=>{
  assert.equal((await worker.fetch(post({question},'https://example.org'),env)).status,403)
  const preflight=await worker.fetch(new Request(url,{method:'OPTIONS',headers:{Origin:origin}}),env)
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin)
  for(const body of [{question:' '},{question:'a'.repeat(301)},{question,extra:true},{question:'a'.repeat(2100)}])
    assert.equal((await worker.fetch(post(body),env)).status,400)
  assert.equal((await worker.fetch(post({question}),{SITE_ORIGIN:origin})).status,503)
})
