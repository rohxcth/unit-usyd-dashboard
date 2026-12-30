import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays } from '@/lib/org'
import { sendAutoSummaryEmail } from '@/lib/resend'

/** Once a week, starting on a Monday, tells the President what changed by itself. */
export async function sendWeeklySummary(db: SupabaseClient, today: string) {
  const { data: state } = await db.from('auto_sync').select('data').eq('source', 'weekly').maybeSingle()
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7))
  if (state?.data?.week === monday) return { week: monday, applied: 0 }
  const from = new Date(Date.now() - 7 * 86400_000).toISOString()
  const [{ data: updates, error }, { data: waiting }, { data: people }, { data: broken }] = await Promise.all([
    db.from('auto_updates').select('title,summary').in('state', ['applied', 'accepted']).gte('created_at', from).order('created_at'),
    db.from('auto_updates').select('title,summary').eq('state', 'review').order('created_at'),
    db.from('profiles').select('email').eq('role', 'president').eq('status', 'active'),
    db.from('auto_sync').select('error').not('error', 'is', null).neq('source', 'weekly'),
  ])
  if (error) throw new Error(error.message)
  const to = (people ?? []).map((p) => p.email).filter(Boolean)
  if (to.length && (updates?.length || waiting?.length || broken?.length)) {
    const sent = await sendAutoSummaryEmail(to, updates ?? [], waiting ?? [], (broken ?? []).map((b) => b.error))
    if (!sent || sent.error) throw new Error(`The weekly summary could not be sent${sent?.error ? `: ${sent.error.message}` : ', because email is not set up'}.`)
  }
  return { week: monday, applied: 0 }
}
