import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SettingsClient } from './settings-client'
import { isCore, isDirector } from '@/types'
import type { Profile } from '@/types'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  // Template tasks (for core/directors to manage)
  const canManageTemplate = isCore(profile.role) || isDirector(profile.role)
  let templateTasks = null
  if (canManageTemplate) {
    const { data } = await supabase
      .from('event_template_tasks')
      .select('*')
      .order('bucket')
      .order('order_index')
    templateTasks = data
  }

  return (
    <SettingsClient
      profile={profile as Profile}
      templateTasks={templateTasks ?? []}
      canManageTemplate={canManageTemplate}
    />
  )
}
