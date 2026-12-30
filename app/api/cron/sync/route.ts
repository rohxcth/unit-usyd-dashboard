import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { today } from '@/lib/org'
import { syncInbox } from '@/lib/auto/inbox'
import { syncSheet } from '@/lib/auto/sheet'
import { sendWeeklySummary } from '@/lib/auto/weekly'

export const maxDuration = 300

function allowed(request: Request) {
  const secret = process.env.CRON_SECRET, given = Buffer.from(request.headers.get('authorization') ?? ''), want = Buffer.from(`Bearer ${secret}`)
  return !!secret && given.length === want.length && timingSafeEqual(given, want)
}

/** Run by the timer. Each part switches on only once the President connects it in Settings, and one failing never stops the others. */
export async function GET(request: Request) {
  if (!allowed(request)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 })
  const db = createServiceClient(), day = today(), report: Record<string, string> = {}
  const { data: links, error } = await db.from('auto_connections').select('source,secret')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const inbox = links.find((l) => l.source === 'email')?.secret, sheet = links.find((l) => l.source === 'sheet')?.secret
  const jobs = [
    { source: 'email', on: inbox, run: () => syncInbox(db, day, inbox!) },
    { source: 'sheet', on: sheet, run: () => syncSheet(db, day, sheet!) },
    { source: 'weekly', on: inbox || sheet, run: () => sendWeeklySummary(db, day) },
  ]
  for (const { source, on, run } of jobs) {
    if (!on) { report[source] = 'off'; continue }
    try {
      const { applied, ...data } = await run()
      const { error } = await db.from('auto_sync').upsert({ source, data, checked_at: new Date().toISOString(), error: null })
      if (error) throw new Error(error.message)
      report[source] = `ok, ${applied} updates`
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong'
      console.error(`[auto] ${source}`, message)
      // Keep the old position, so the next check picks up from the same place.
      const { data } = await db.from('auto_sync').update({ error: message }).eq('source', source).select('source')
      if (!data?.length) await db.from('auto_sync').insert({ source, error: message })
      report[source] = `failed: ${message}`
    }
  }
  return NextResponse.json(report)
}
