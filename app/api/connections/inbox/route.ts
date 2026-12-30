import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { fail } from '@/lib/route'
import { INBOX, SCOPE, loadLinks, withPresident } from '@/lib/auto/connect'

/** Sends the President to Google to approve reading, and only reading, the shared inbox. */
export const GET = (request: Request) => withPresident(async ({ db }) => {
  const { google } = await loadLinks(db)
  if (!google) return fail('Save the Google details first')
  const state = randomBytes(24).toString('hex'), url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: google.id, redirect_uri: new URL('/api/connections/inbox/callback', request.url).toString(),
    response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', login_hint: INBOX, state,
  }).toString()
  const res = NextResponse.redirect(url)
  res.cookies.set('inbox_state', state, { httpOnly: true, secure: url.protocol === 'https:' && request.url.startsWith('https'), sameSite: 'lax', maxAge: 600, path: '/api/connections/inbox' })
  return res
})
