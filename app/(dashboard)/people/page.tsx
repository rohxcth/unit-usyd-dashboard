import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { PeopleClient } from './people-client'
import type { Profile, ApprovalRequest } from '@/types'

export default async function PeoplePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: profile },
    { data: members },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('profiles').select('*').eq('status', 'active').order('full_name'),
  ])

  if (!profile) redirect('/login')

  return (
    <PeopleClient
      members={members as Profile[] ?? []}
      pendingRequests={[]}
      currentProfile={profile as Profile}
      isCore={true}
    />
  )
}
