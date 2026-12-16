import {writeFileSync} from 'node:fs'
import {cards} from '../src/radio/knowledge.ts'
import {model,endpoint,embedInput,normalized} from '../worker/embedding.ts'
const key = process.env.GEMINI_API_KEY
if (!key) throw Error('Configure GEMINI_API_KEY for indexing')
const requests = cards.map(c=>embedInput('title: '+c.id+' | text: '+c.text))
const r=await fetch(endpoint+':batchEmbedContents',{
  method:'POST',redirect:'manual',signal:AbortSignal.timeout(30000),
  headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({requests})
})
if(!r.ok) throw Error('Indexing failed with status '+r.status)
const {embeddings}=await r.json()
if(embeddings?.length!==cards.length) throw Error('Incomplete batch')
const rows=cards.map((c,i)=>({
  id:c.id, text:c.text, vector:normalized(embeddings[i].values).map(v=>Math.round(v*10000))
}))
writeFileSync(new URL('../worker/vectors.json',import.meta.url),JSON.stringify({model,rows})+'\n')
console.log('Indexed',rows.length,'portfolio cards')
