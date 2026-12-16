const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export async function onRequest({ request, env }) {
  const ready = Boolean(env.RESEND_API_KEY && env.CONTACT_FROM)
  if (request.method === 'GET') return reply({ ready })
  if (request.method !== 'POST') return reply({}, 405)
  if (!ready) return reply({}, 503)
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({}, 403)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({}, 415)
  if (Number(request.headers.get('content-length')) > 32000) return reply({}, 413)

  const body = await request.json().catch(() => null)
  const fields = [body?.name, body?.email, body?.message]
  if (!fields.every(value => typeof value === 'string' && value.trim())) return reply({}, 400)
  const [name, email, message] = fields.map(value => value.trim())
  if (name.length > 120 || /[\r\n]/.test(name) || message.length > 5000 ||
      email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return reply({}, 400)

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.CONTACT_FROM,
        to: ['mr.fakir.mohammed@gmail.com'],
        reply_to: email,
        subject: 'Portfolio message from ' + name,
        text: message + '\n\n' + name + '\n' + email,
      }),
    })
    if (!response.ok || !(await response.json()).id) return reply({}, 502)
    return reply({ status: 'accepted' }, 202)
  } catch {
    return reply({}, 502)
  }
}
