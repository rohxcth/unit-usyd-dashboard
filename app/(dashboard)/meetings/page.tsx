import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { MeetingsClient } from './meetings-client'
import type { Profile } from '@/types'

export default async function MeetingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: meetings } = await supabase
    .from('meetings')
    .select('*, creator:profiles!meetings_created_by_fkey(id,full_name,avatar_url)')
    .order('meeting_date', { ascending: false })

  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role')
    .eq('status', 'active')
    .order('full_name')

  return (
    <MeetingsClient
      initialMeetings={meetings ?? []}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
    />
  )
}
