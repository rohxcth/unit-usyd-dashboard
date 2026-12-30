import { redirect } from 'next/navigation'
import { AutoUpdates, type AutoRow, type SyncRow } from './auto-updates'
import { SponsorsClient } from './sponsors-client'
import { loadSession, loadTasks } from '@/lib/session'
import { canSeeSponsors } from '@/lib/org'
import type { Sponsor } from '@/lib/sponsors'

const AUTO = 'id,source,sponsor_id,title,summary,changes,proposal,added_firm,state,created_at'

export default async function SponsorsPage() {
  const session = await loadSession()
  if (!canSeeSponsors(session.me)) redirect('/')
  const [{ data, error }, tasks, { data: waiting }, { data: recent }, { data: checks }] = await Promise.all([
    session.supabase.from('sponsors').select('*, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)').order('name'),
    loadTasks(session),
    session.supabase.from('auto_updates').select(AUTO).eq('state', 'review').order('created_at'),
    session.supabase.from('auto_updates').select(AUTO).neq('state', 'review').order('created_at', { ascending: false }).limit(30),
    session.supabase.from('auto_sync').select('source,checked_at,error').in('source', ['email', 'sheet']),
  ])
  if (error) throw new Error(`Could not load sponsors: ${error.message}`)
  const firms = data as Sponsor[]
  return (
    <div className="space-y-5">
      <AutoUpdates waiting={(waiting ?? []) as AutoRow[]} recent={(recent ?? []) as AutoRow[]} checks={(checks ?? []) as SyncRow[]} firms={firms.map(({ id, name }) => ({ id, name }))} />
      <SponsorsClient firms={firms} tasks={tasks.filter((t) => t.sponsor_id && t.status !== 'completed')} people={session.people} />
    </div>
  )
}
