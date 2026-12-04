import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SponsorsClient } from './sponsors-client'
import type { Profile } from '@/types'

export const dynamic = 'force-dynamic'

export default async function SponsorsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: sponsors } = await supabase
    .from('sponsors')
    .select(`
      *,
      owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url),
      sponsor_tasks(id,title,notes,assigned_to,due_date,status,created_at,updated_at,assignee:profiles!sponsor_tasks_assigned_to_fkey(id,full_name,avatar_url))
    `)
    .order('created_at', { ascending: false })

  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role')
    .eq('status', 'active')
    .order('full_name')

  return (
    <SponsorsClient
      initialSponsors={(sponsors ?? []) as any}
      members={(members ?? []) as Profile[]}
      currentProfile={profile as Profile}
    />
  )
}
