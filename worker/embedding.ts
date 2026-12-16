export const model = 'models/gemini-embedding-2'
export const endpoint = 'https://generativelanguage.googleapis.com/v1beta/' + model
export const dimensions = 768
export const embedInput = (text: string) => ({
  model, content: { parts: [{ text }] }, outputDimensionality: dimensions,
})
export function normalized(values: number[]) {
  if (values?.length !== dimensions || !values.every(Number.isFinite)) throw Error('Invalid embedding')
  const norm = Math.hypot(...values)
  if (!norm) throw Error('Empty embedding')
  return values.map(v => v / norm)
}

export async function embedQuery(key: string, question: string, signal: AbortSignal) {
  const response = await fetch(endpoint + ':embedContent', {
    method:'POST', redirect:'manual', signal,
    headers:{ 'x-goog-api-key':key, 'Content-Type':'application/json' },
    body:JSON.stringify(embedInput('task: search result | query: ' + question)),
  })
  if (!response.ok) throw Error('Embedding unavailable')
  return normalized((await response.json()).embedding.values)
}
