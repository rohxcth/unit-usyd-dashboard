import { redirect } from 'next/navigation'
import { SponsorsClient } from './sponsors-client'
import { loadSession, loadTasks } from '@/lib/session'
import { canSeeSponsors } from '@/lib/org'
import type { Sponsor } from '@/lib/sponsors'

export default async function SponsorsPage() {
  const session = await loadSession()
  if (!canSeeSponsors(session.me)) redirect('/')
  const [{ data, error }, tasks] = await Promise.all([
    session.supabase.from('sponsors').select('*, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)').order('name'),
    loadTasks(session),
  ])
  if (error) throw new Error(`Could not load sponsors: ${error.message}`)
  return <SponsorsClient firms={data as Sponsor[]} tasks={tasks.filter((t) => t.sponsor_id && t.status !== 'completed')} people={session.people} />
}
