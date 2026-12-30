import { notFound, redirect } from 'next/navigation'
import { SponsorDetail } from './sponsor-detail-client'
import { loadSession, loadTasks } from '@/lib/session'
import { canSeeSponsors } from '@/lib/org'
import type { Sponsor, SponsorLog } from '@/lib/sponsors'

export default async function SponsorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await loadSession()
  if (!canSeeSponsors(session.me)) redirect('/')
  const [{ data: firm }, { data: logs }, tasks] = await Promise.all([
    session.supabase.from('sponsors').select('*').eq('id', id).maybeSingle(),
    session.supabase.from('sponsor_logs').select('*').eq('sponsor_id', id).order('created_at', { ascending: false }),
    loadTasks(session),
  ])
  if (!firm) notFound()
  return <SponsorDetail firm={firm as Sponsor} logs={(logs ?? []) as SponsorLog[]} tasks={tasks.filter((t) => t.sponsor_id === id)} me={session.me} people={session.people} />
}
