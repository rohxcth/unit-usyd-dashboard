import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { SponsorDetailClient } from './sponsor-detail-client'
import type { Profile } from '@/types'

export const dynamic = 'force-dynamic'

export default async function SponsorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: sponsor } = await supabase
    .from('sponsors')
    .select('*, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)')
    .eq('id', id)
    .single()

  if (!sponsor) notFound()

  const { data: sponsorTasks } = await supabase
    .from('sponsor_tasks')
    .select('*, assignee:profiles!sponsor_tasks_assigned_to_fkey(id,full_name,avatar_url)')
    .eq('sponsor_id', id)
    .order('created_at', { ascending: true })

  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role')
    .eq('status', 'active')
    .order('full_name')

  return (
    <SponsorDetailClient
      sponsor={sponsor as any}
      initialTasks={(sponsorTasks ?? []) as any}
      members={(members ?? []) as Profile[]}
      currentProfile={profile as Profile}
    />
  )
}
