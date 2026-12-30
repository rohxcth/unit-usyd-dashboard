import { PeopleClient } from './people-client'
import { loadSession } from '@/lib/session'
import { isPresident } from '@/lib/org'
import type { Profile } from '@/types'

export default async function PeoplePage() {
  const { supabase, me } = await loadSession()
  const { data } = await supabase.from('profiles').select('*').in('status', ['active', 'pending']).order('full_name')
  const all = (data ?? []) as Profile[], president = isPresident(me)
  return <PeopleClient members={all.filter((p) => p.status === 'active')} pending={president ? all.filter((p) => p.status === 'pending') : []} meId={me.id} canManage={president} />
}
