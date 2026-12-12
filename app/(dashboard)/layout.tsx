import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { TopBanner } from '@/components/layout/top-banner'
import type { Profile } from '@/types'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile || !profile.role) redirect('/onboarding')

  return (
    <div className="flex h-full min-h-screen">
      <Sidebar profile={profile as Profile} />
      <main className="flex-1 lg:pl-64 min-h-screen bg-[#F5F7FA] pb-20 lg:pb-0">
        <TopBanner profile={profile as Profile} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
          {children}
        </div>
      </main>
    </div>
  )
}
