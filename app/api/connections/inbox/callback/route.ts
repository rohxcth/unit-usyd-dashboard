import { NextResponse, type NextRequest } from 'next/server'
import { env } from '@/lib/auto/env'
import { INBOX, SCOPE, loadLinks, withPresident } from '@/lib/auto/connect'

export const GET = (request: NextRequest) => withPresident(async ({ db, userId }) => {
  const back = (inbox: string) => {
    const res = NextResponse.redirect(new URL(`/settings?inbox=${inbox}`, request.url))
    res.cookies.set('inbox_state', '', { maxAge: 0, path: '/api/connections/inbox' })
    return res
  }
  const q = request.nextUrl.searchParams, state = request.cookies.get('inbox_state')?.value
  if (!q.get('code') || !state || q.get('state') !== state) return back('cancelled')
  const { google } = await loadLinks(db)
  if (!google) return back('failed')
  const res = await fetch(`${env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com')}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code', code: q.get('code')!, client_id: google.id, client_secret: google.secret,
      redirect_uri: new URL('/api/connections/inbox/callback', request.url).toString(),
    }),
  })
  const token = await res.json()
  if (!res.ok || !token.refresh_token) return back('failed')
  // Refuse anything wider than reading, so this sign-in could never send or delete.
  if (token.scope !== SCOPE) return back('scope')
  const profile = await fetch(`${env('GMAIL_URL', 'https://gmail.googleapis.com')}/gmail/v1/users/me/profile`, { headers: { Authorization: `Bearer ${token.access_token}` } })
  if (!profile.ok) return back('failed')
  if ((await profile.json()).emailAddress?.toLowerCase() !== INBOX) return back('account')
  const { error } = await db.from('auto_connections').upsert({ source: 'email', secret: token.refresh_token, label: INBOX, connected_by: userId, connected_at: new Date().toISOString() })
  return back(error ? 'failed' : 'connected')
})
