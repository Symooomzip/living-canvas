// One conditional write reserves both limits together. D1 serializes writes.
export const reserveSQL = `INSERT INTO radio_usage (day, hour, visitor)
  SELECT ?1, ?2, ?3
  WHERE (SELECT COUNT(*) FROM radio_usage WHERE day=?1) < 200
    AND (SELECT COUNT(*) FROM radio_usage WHERE hour=?2 AND visitor=?3) < 15
  RETURNING 1 AS reserved`
export interface Limits {
  RADIO_DB?: { prepare(sql:string): { bind(...values:(string|number)[]): { first():Promise<unknown> } } }
  QUOTA_SECRET?: string
}

export async function reserve(request:Request,env:Limits) {
  const db=env.RADIO_DB
  // Wrangler can omit the edge header. Only the loopback preview gets a shared local bucket.
  const ip=request.headers.get('CF-Connecting-IP') ??
    (new URL(request.url).hostname==='127.0.0.1' ? 'local' : null)
  if(!db || !env.QUOTA_SECRET || !ip) throw Error('Quota unavailable')
  const hour=Math.floor(Date.now()/3600000)
  const bytes=new TextEncoder()
  const key=await crypto.subtle.importKey('raw',bytes.encode(env.QUOTA_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const hash=await crypto.subtle.sign('HMAC',key,bytes.encode(hour+'|'+ip))
  const visitor=btoa(String.fromCharCode(...new Uint8Array(hash)))
  return Boolean(await db.prepare(reserveSQL).bind(Math.floor(hour/24),hour,visitor).first())
}
