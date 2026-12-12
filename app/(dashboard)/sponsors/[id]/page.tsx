import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { SponsorDetailClient } from './sponsor-detail-client'
import type { Profile } from '@/types'

export default async function SponsorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: profile },
    { data: sponsor },
    { data: sponsorTasks },
    { data: members },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('sponsors').select('*, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)').eq('id', id).single(),
    supabase.from('sponsor_tasks').select('*, assignee:profiles!sponsor_tasks_assigned_to_fkey(id,full_name,avatar_url)').eq('sponsor_id', id).order('created_at', { ascending: true }),
    supabase.from('profiles').select('id,full_name,avatar_url,email,role').eq('status', 'active').order('full_name'),
  ])

  if (!profile) redirect('/login')
  if (!sponsor) notFound()

  return (
    <SponsorDetailClient
      sponsor={sponsor as any}
      initialTasks={(sponsorTasks ?? []) as any}
      members={(members ?? []) as Profile[]}
      currentProfile={profile as Profile}
    />
  )
}
