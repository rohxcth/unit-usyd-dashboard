import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { PeopleClient } from './people-client'
import { isCore } from '@/types'
import type { Profile, ApprovalRequest } from '@/types'

export default async function PeoplePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const userIsCore = isCore(profile.role)

  const { data: members } = await supabase
    .from('profiles')
    .select('*')
    .eq('status', 'active')
    .order('full_name')

  let pendingRequests: (ApprovalRequest & { profile: Profile })[] = []
  if (userIsCore) {
    const { data } = await supabase
      .from('approval_requests')
      .select('*, profile:profiles!approval_requests_user_id_fkey(*)')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
    pendingRequests = (data as any[]) ?? []
  }

  return (
    <PeopleClient
      members={members as Profile[] ?? []}
      pendingRequests={pendingRequests}
      currentProfile={profile as Profile}
      isCore={userIsCore}
    />
  )
}
