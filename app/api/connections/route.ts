import { NextResponse } from 'next/server'
import { fail } from '@/lib/route'
import { env } from '@/lib/auto/env'
import { fileLink, withPresident } from '@/lib/auto/connect'

/** Saves the sponsor list link. */
export async function POST(request: Request) {
  const link = fileLink(String((await request.json()).link ?? ''))
  if (!link) return fail('Paste a OneDrive or SharePoint sharing link')
  return withPresident(async ({ db, userId }) => {
    const { error } = await db.from('auto_connections').upsert({ source: 'sheet', secret: link, label: 'National sponsor list', connected_by: userId, connected_at: new Date().toISOString() })
    return error ? fail(error.message) : NextResponse.json({ data: { id: 'sheet' } })
  })
}

export async function DELETE(request: Request) {
  const { source } = await request.json()
  if (!['email', 'sheet'].includes(source)) return fail('Missing connection')
  return withPresident(async ({ db }) => {
    const { data, error } = await db.from('auto_connections').delete().eq('source', source).select('secret')
    if (error) return fail(error.message)
    // Tell Google too, so the old sign-in stops working everywhere.
    if (source === 'email' && data[0]) await fetch(`${env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com')}/revoke`, { method: 'POST', body: new URLSearchParams({ token: data[0].secret }) }).catch(() => null)
    // Forget the old place, so reconnecting later starts fresh instead of replaying weeks of email.
    await db.from('auto_sync').delete().eq('source', source)
    return NextResponse.json({ data: { id: source } })
  })
}
