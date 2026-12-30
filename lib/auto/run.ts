import type { SupabaseClient } from '@supabase/supabase-js'
import { today } from '@/lib/org'
import { loadLinks } from './connect'
import { syncInbox } from './inbox'
import { syncSheet } from './sheet'
import { sendWeeklySummary } from './weekly'

/** Runs every connected check. Each part is on only once the President connects it, and one failing never stops the others. */
export async function runChecks(db: SupabaseClient, weekly: boolean) {
  const day = today(), report: Record<string, string> = {}
  const { email, sheet, ai, google } = await loadLinks(db)
  const jobs = [
    { source: 'email', on: !!email, run: () => syncInbox(db, day, email!, google, ai) },
    { source: 'sheet', on: !!sheet, run: () => syncSheet(db, day, sheet!) },
    { source: 'weekly', on: weekly && !!(email || sheet), run: () => sendWeeklySummary(db, day) },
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
  return report
}
