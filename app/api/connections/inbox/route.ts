import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { env } from '@/lib/auto/env'
import { INBOX, SCOPE, withPresident } from '@/lib/auto/connect'

/** Sends the President to Google to approve reading, and only reading, the shared inbox. */
export const GET = (request: Request) => withPresident(async () => {
  const state = randomBytes(24).toString('hex'), url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: env('GOOGLE_CLIENT_ID'), redirect_uri: new URL('/api/connections/inbox/callback', request.url).toString(),
    response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', login_hint: INBOX, state,
  }).toString()
  const res = NextResponse.redirect(url)
  res.cookies.set('inbox_state', state, { httpOnly: true, secure: url.protocol === 'https:' && request.url.startsWith('https'), sameSite: 'lax', maxAge: 600, path: '/api/connections/inbox' })
  return res
})
