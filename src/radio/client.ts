import { deadlineMs, parseResult } from './protocol.ts'
import type { Memory } from './conversation.ts'

export async function askWorker(url: string, question: string, signal: AbortSignal, send = fetch, memory?:Memory) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (!url || signal.aborted) return
  signal.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, deadlineMs + 1500)
  try {
    const response = await send(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, memory }), credentials: 'omit', redirect: 'error',
      signal: controller.signal, referrerPolicy: 'no-referrer',
    })
    if (response.ok) return parseResult(await response.json())
  } catch {
    // Network loss, cancellation and unexpected bodies all use the local guide.
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}
