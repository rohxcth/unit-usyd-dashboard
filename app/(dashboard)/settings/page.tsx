import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Connections, type Connection } from './connections'
import { createServiceClient } from '@/lib/supabase/server'
import { SettingsClient } from './settings-client'
import { isCore, isDirector } from '@/types'
import type { Profile } from '@/types'

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ inbox?: string }> }) {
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

  // Asks for the label only. The sign-in itself never leaves the server.
  const president = profile.role === 'president' && profile.status === 'active'
  const { data: links } = president ? await createServiceClient().from('auto_connections').select('source,label,connected_at') : { data: null }

  return (
    <div className="space-y-8">
    {president && <Connections links={(links ?? []) as Connection[]} aiReady={!!process.env.ANTHROPIC_API_KEY} timerReady={!!process.env.CRON_SECRET} result={(await searchParams).inbox} />}
    <SettingsClient
      profile={profile as Profile}
      templateTasks={templateTasks ?? []}
      canManageTemplate={canManageTemplate}
    />
    </div>
  )
}
