import { redirect } from 'next/navigation'
import { FinancesClient } from './finances-client'
import { canEditFinances, canSeeFinances, type Budget, type Entry, type SponsorMoney, type Start } from '@/lib/finance'
import { loadSession } from '@/lib/session'
import { today } from '@/lib/org'

export default async function FinancesPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { supabase, me } = await loadSession()
  if (!canSeeFinances(me)) redirect('/')
  const { year } = await searchParams, now = Number(today().slice(0, 4))
  // The database returns 1,000 rows at a time, and a missing page would make every total wrong.
  const entries: Entry[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('finance_entries').select('id,happened_on,description,amount,category,event_id,note,receipt_url')
      .order('happened_on', { ascending: false }).order('id').range(from, from + 999)
    if (error) throw new Error(`Could not load finances: ${error.message}`)
    entries.push(...(data as Entry[]))
    if (data.length < 1000) break
  }
  const [budgets, start, sponsors, events] = await Promise.all([
    supabase.from('finance_budgets').select('year,category,amount'),
    supabase.from('finance_start').select('balance,on_date').maybeSingle(),
    supabase.rpc('finance_sponsors'),
    supabase.from('events').select('id,name').order('event_date', { ascending: false }),
  ])
  const problem = budgets.error ?? start.error ?? sponsors.error ?? events.error
  if (problem) throw new Error(`Could not load finances: ${problem.message}`)
  return (
    <FinancesClient entries={entries} budgets={budgets.data as Budget[]} start={start.data as Start | null} sponsors={sponsors.data as SponsorMoney[]}
      events={events.data as { id: string; name: string }[]} canEdit={canEditFinances(me)} year={/^20\d\d$/.test(year ?? '') ? Number(year) : now} thisYear={now} />
  )
}
