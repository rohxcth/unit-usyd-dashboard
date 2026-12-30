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

/** Run by the timer. Each part switches on only once its own setting is filled in, and one failing never stops the others. */
export async function GET(request: Request) {
  if (!allowed(request)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 })
  const db = createServiceClient(), day = today(), report: Record<string, string> = {}
  const jobs = [
    { source: 'email', on: process.env.INBOX_REFRESH_TOKEN, run: () => syncInbox(db, day) },
    { source: 'sheet', on: process.env.SPONSOR_LIST_URL, run: () => syncSheet(db, day) },
    { source: 'weekly', on: process.env.INBOX_REFRESH_TOKEN || process.env.SPONSOR_LIST_URL, run: () => sendWeeklySummary(db, day) },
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
