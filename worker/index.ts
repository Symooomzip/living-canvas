import { generate, type Env } from './engine.ts'
import { emptyMemory, validMemory } from '../src/radio/conversation.ts'
import { reserve, type Limits } from './quota.ts'

async function readQuestion(request: Request) {
  if (!request.body) return
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let body = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.length
    if (bytes > 6144) {
      await reader.cancel()
      return
    }
    body += decoder.decode(value, { stream: true })
  }
  const data = JSON.parse(body + decoder.decode())
  if (typeof data?.question !== 'string' || data.question.length > 300 || !data.question.trim() ||
    Object.keys(data).some(k=>k!=='question' && k!=='memory')) return
  const memory=data.memory ?? emptyMemory
  if (!validMemory(memory)) return
  return {question:data.question.trim(),memory}
}

export default {
  async fetch(request: Request, env: Env & Limits): Promise<Response> {
    if (new URL(request.url).pathname !== '/api/radio') return new Response(null, { status: 404 })
    const origin = request.headers.get('Origin')
    if (!origin || origin !== env.SITE_ORIGIN) return new Response(null, { status: 403 })
    const headers = {
      'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Cache-Control': 'no-store',
      'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type',
    }
    const empty = (status: number) => new Response(null, { headers, status })
    if (request.method === 'OPTIONS') return empty(204)
    if (request.method !== 'POST') return empty(405)
    if (env.RADIO_ENABLED !== 'true') return empty(503)
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return empty(415)
    const input = await readQuestion(request).catch(() => undefined)
    if (!input) return empty(400)
    try {
      if (!await reserve(request,env)) return empty(429)
    } catch { return empty(503) }
    const result = await generate(env, input.question, request.signal,fetch,undefined,input.memory)
    return result ? Response.json(result, { headers }) : empty(503)
  },
}
