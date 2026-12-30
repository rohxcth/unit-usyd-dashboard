import { NextResponse } from 'next/server'
import { fail } from '@/lib/route'
import { env } from '@/lib/auto/env'
import { checkKey } from '@/lib/auto/read-email'
import { fileLink, withPresident } from '@/lib/auto/connect'

/** Saves one step of the setup, after checking it looks right. */
export async function POST(request: Request) {
  const body = await request.json(), text = (k: string) => String(body[k] ?? '').trim()
  return withPresident(async ({ db, userId }) => {
    const save = async (source: string, secret: string, label: string) => {
      const { error } = await db.from('auto_connections').upsert({ source, secret, label, connected_by: userId, connected_at: new Date().toISOString() })
      return error ? fail(error.message) : NextResponse.json({ data: { id: source } })
    }
    if (body.source === 'ai') {
      const key = text('key')
      if (!key.startsWith('sk-ant-')) return fail('An Anthropic key starts with sk-ant-')
      const problem = await checkKey(key)
      return problem ? fail(problem) : save('ai', key, `Key ending ${key.slice(-4)}`)
    }
    if (body.source === 'google') {
      const id = text('id'), secret = text('secret')
      if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return fail('The Client ID ends with .apps.googleusercontent.com')
      if (!secret || secret === id) return fail('Paste the Client secret too')
      // An inbox sign-in only works with the Google details it was made with.
      await db.from('auto_connections').delete().eq('source', 'email')
      return save('google', JSON.stringify({ id, secret }), `${id.slice(0, 12)}…`)
    }
    const link = fileLink(text('link'))
    return link ? save('sheet', link, 'National sponsor list') : fail('Paste a OneDrive or SharePoint sharing link')
  })
}

export async function DELETE(request: Request) {
  const { source } = await request.json()
  if (!['email', 'sheet', 'ai', 'google'].includes(source)) return fail('Missing connection')
  return withPresident(async ({ db }) => {
    const { data, error } = await db.from('auto_connections').delete().eq('source', source).select('secret')
    if (error) return fail(error.message)
    // Tell Google too, so the old sign-in stops working everywhere.
    if (source === 'email' && data[0]) await fetch(`${env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com')}/revoke`, { method: 'POST', body: new URLSearchParams({ token: data[0].secret }) }).catch(() => null)
    if (source === 'google') await db.from('auto_connections').delete().eq('source', 'email')
    // Forget the old place, so reconnecting later starts fresh instead of replaying weeks of email.
    await db.from('auto_sync').delete().eq('source', source)
    return NextResponse.json({ data: { id: source } })
  })
}
