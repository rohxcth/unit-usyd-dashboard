import { redirect } from 'next/navigation'
import { FinancesClient } from './finances-client'
import { canEditFinances, canSeeFinances, fiscalYear, type Entry, type PlanLine, type Prospect, type SponsorMoney, type Start } from '@/lib/finance'
import { loadSession } from '@/lib/session'
import { today } from '@/lib/org'

export default async function FinancesPage({ searchParams }: { searchParams: Promise<{ year?: string; view?: string }> }) {
  const { supabase, me } = await loadSession()
  if (!canSeeFinances(me)) redirect('/')
  const { year, view } = await searchParams, now = fiscalYear(today())
  // The database returns 1,000 rows at a time, and a missing page would make every total wrong.
  const entries: Entry[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('finance_entries').select('id,happened_on,description,amount,category,event_id,note,receipt_url,cost_type,for_year')
      .order('happened_on', { ascending: false }).order('id').range(from, from + 999)
    if (error) throw new Error(`Could not load finances: ${error.message}`)
    entries.push(...(data as Entry[]))
    if (data.length < 1000) break
  }
  const [plan, start, sponsors, events, prospects] = await Promise.all([
    supabase.from('finance_plan').select('id,year,section,name,amount,note,position').order('position').order('name'),
    supabase.from('finance_start').select('balance,on_date').maybeSingle(),
    supabase.rpc('finance_sponsors'),
    supabase.from('events').select('id,name,event_date').order('event_date', { ascending: false }),
    supabase.rpc('finance_outlook'),
  ])
  const problem = plan.error ?? start.error ?? sponsors.error ?? events.error ?? prospects.error
  if (problem) throw new Error(`Could not load finances: ${problem.message}`)
  return (
    <FinancesClient entries={entries} plan={plan.data as PlanLine[]} prospects={prospects.data as Prospect[]} view={view === 'costs' || view === 'budget' ? view : 'overview'} start={start.data as Start | null} sponsors={sponsors.data as SponsorMoney[]}
      events={events.data as { id: string; name: string; event_date: string }[]} canEdit={canEditFinances(me)} year={/^20\d\d$/.test(year ?? '') ? Number(year) : now} thisYear={now} />
  )
}
