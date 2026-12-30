import { redirect } from 'next/navigation'
import { TrackerClient, type TrackerSponsor } from './tracker-client'
import { loadSession } from '@/lib/session'
import { canSeeSponsors } from '@/lib/org'

export default async function TrackerPage() {
  const { supabase, me } = await loadSession()
  if (!canSeeSponsors(me)) redirect('/')
  const { data } = await supabase.from('sponsors')
    .select('id, name, status, category, chapter, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)').order('created_at', { ascending: false })
  return <TrackerClient initialSponsors={(data ?? []) as unknown as TrackerSponsor[]} />
}
