import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { PeopleClient } from './people-client'
import type { Profile, ApprovalRequest } from '@/types'

export default async function PeoplePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: members } = await supabase
    .from('profiles')
    .select('*')
    .eq('status', 'active')
    .order('full_name')

  return (
    <PeopleClient
      members={members as Profile[] ?? []}
      pendingRequests={[]}
      currentProfile={profile as Profile}
      isCore={true}
    />
  )
}
