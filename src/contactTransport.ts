import { email } from './data'

export type Draft = { name: string; email: string; message: string }
// delivered: the provider confirmed delivery. accepted: it only took the submission.
export type Outcome =
  | { kind: 'delivered' }
  | { kind: 'accepted' }
  | { kind: 'rejected'; detail: string }
  | { kind: 'unknown' }

export const TIMEOUT = 15000

/*
 * How the letter is sent:
 *  - VITE_CONTACT_ENDPOINT: POST JSON { name, email, message }. The endpoint keeps its credentials
 *    server-side and answers { "status": "delivered" } only with a real delivery receipt;
 *    any other 2xx counts as accepted.
 *  - ?contact=delivered|accepted|slow|reject|timeout: simulated responses, local development only.
 *  - Otherwise mailto: the draft opens in the visitor's email app and is never shown as sent.
 */
const endpoint = import.meta.env.VITE_CONTACT_ENDPOINT as string | undefined
const simulated = import.meta.env.DEV ? new URLSearchParams(location.search).get('contact') : null
export const SIMULATION = ['delivered', 'accepted', 'slow', 'reject', 'timeout'].includes(simulated ?? '')
  ? (simulated as string)
  : null
export const MODE: 'endpoint' | 'simulated' | 'mailto' = SIMULATION ? 'simulated' : endpoint ? 'endpoint' : 'mailto'

export function mailto(d: Draft) {
  const subject = `Hello from ${d.name}`
  const body = `${d.message}\n\n${d.name}\n${d.email}`
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Timed out', 'AbortError'))
    })
  })

async function simulate(signal: AbortSignal): Promise<Outcome> {
  if (SIMULATION === 'timeout') await wait(TIMEOUT * 4, signal)
  await wait(SIMULATION === 'slow' ? 5000 : 1100, signal)
  if (SIMULATION === 'reject') return { kind: 'rejected', detail: 'The mail service refused the message (simulated).' }
  return { kind: SIMULATION === 'accepted' ? 'accepted' : 'delivered' }
}

export async function send(d: Draft): Promise<Outcome> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), TIMEOUT)
  try {
    if (MODE === 'simulated') return await simulate(abort.signal)
    const res = await fetch(endpoint || '/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(d),
      signal: abort.signal,
    })
    if (!res.ok) return { kind: 'rejected', detail: `The mail service answered ${res.status}.` }
    const json = await res.json().catch(() => ({}))
    if (res.headers.get('content-type')?.includes('text/html') || (!endpoint && json?.status !== 'accepted'))
      return { kind: 'unknown' }
    return { kind: json?.status === 'delivered' ? 'delivered' : 'accepted' }
  } catch (e) {
    // After a timeout the message may or may not have gone: never resend on our own.
    if ((e as Error).name === 'AbortError') return { kind: 'unknown' }
    return { kind: 'rejected', detail: 'The mail service could not be reached.' }
  } finally {
    clearTimeout(timer)
  }
}
