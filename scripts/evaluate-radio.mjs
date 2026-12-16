import {searches,shortcuts} from '../tests/radio-cases.mjs'
import {emptyMemory,remember,shortcut,contextualFallback} from '../src/radio/conversation.ts'
import {embedInput,endpoint,normalized} from '../worker/embedding.ts'
import {rank} from '../worker/retrieve.ts'
import {readFileSync, writeFileSync} from 'node:fs'

const path=new URL('../tests/radio-query-vectors.json',import.meta.url)
if(process.argv.includes('--refresh')) {
  const requests=searches.map(([q])=>embedInput('task: search result | query: '+q))
  const response=await fetch(endpoint+':batchEmbedContents',{
    method:'POST',redirect:'manual',signal:AbortSignal.timeout(30000),
    headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    body:JSON.stringify({requests})
  })
  if(!response.ok) throw Error('Evaluation embeddings failed: '+response.status)
  const {embeddings}=await response.json()
  const vectors=Object.fromEntries(searches.map(([q],i)=>[q,normalized(embeddings[i].values).map(v=>Math.round(v*10000))]))
  writeFileSync(path,JSON.stringify(vectors)+'\n')
}
const vectors=JSON.parse(readFileSync(path,'utf8'))
for(const hybrid of [false,true]){
  const failures=[]
  for(const [q,...expected] of searches){
    const ids=rank(q,emptyMemory,hybrid?normalized(vectors[q]):undefined).map(c=>c.id)
    if(!expected.every(id=>ids.includes(id))) failures.push(q)
  }
  console.log(hybrid?'Hybrid':'Lexical', searches.length-failures.length,'/',searches.length, 'misses:',failures)
}
let memory=emptyMemory
for(const [q,...expected] of shortcuts) {
  if(q==='another one') memory=remember(memory,'computer vision',['project:oil-spill-detection-ml'])
  const result=shortcut(q,memory)??contextualFallback(q,memory)
  if(!result?.text || JSON.stringify(result.cards)!==JSON.stringify(expected.filter(Boolean))) throw Error(q)
  memory=remember(memory,q,result.cards)
}
console.log('Conversation cases passed:',shortcuts.length)
