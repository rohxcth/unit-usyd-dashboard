import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TrackerClient } from './tracker-client'

export const dynamic = 'force-dynamic'

export default async function TrackerPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: sponsors } = await supabase
    .from('sponsors')
    .select('id, name, status, category, owner_id, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)')
    .order('created_at', { ascending: false })

  return <TrackerClient initialSponsors={(sponsors ?? []) as any} />
}
