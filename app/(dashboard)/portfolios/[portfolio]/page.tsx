import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { PortfolioClient } from './portfolio-client'
import { PORTFOLIO_LABELS, type Portfolio } from '@/types'
import type { Profile } from '@/types'

const VALID_PORTFOLIOS = ['marketing', 'sponsorship', 'events', 'publications']

export default async function PortfolioPage({ params }: { params: Promise<{ portfolio: string }> }) {
  const { portfolio } = await params
  if (!VALID_PORTFOLIOS.includes(portfolio)) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  // Members in this portfolio — includes role-based overrides:
  // VPI (vp_internals) → events, VPE (vp_externals) → sponsorship, VPO (vp_operations) → marketing & publications
  const PORTFOLIO_EXTRA_ROLES: Record<string, string[]> = {
    events: ['vp_internals'],
    sponsorship: ['vp_externals'],
    marketing: ['vp_operations'],
    publications: ['vp_operations'],
  }
  const extraRoles = PORTFOLIO_EXTRA_ROLES[portfolio] ?? []
  const orFilter = extraRoles.length > 0
    ? `portfolio.eq.${portfolio},${extraRoles.map((r) => `role.eq.${r}`).join(',')}`
    : `portfolio.eq.${portfolio}`

  const { data: members } = await supabase
    .from('profiles')
    .select('*')
    .or(orFilter)
    .eq('status', 'active')
    .order('full_name')

  // All tasks in this portfolio
  const { data: tasks } = await supabase
    .from('tasks')
    .select('*, assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role)')
    .eq('portfolio', portfolio)
    .order('due_date', { ascending: true })

  // All event tasks in this portfolio
  const { data: eventTasks } = await supabase
    .from('event_tasks')
    .select('*, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role), event:events(id,name,event_date)')
    .eq('portfolio', portfolio)
    .order('deadline', { ascending: true })

  // Sponsor tasks (only for sponsorship portfolio)
  const { data: sponsorTasks } = portfolio === 'sponsorship'
    ? await supabase
        .from('sponsor_tasks')
        .select('*, assignee:profiles!sponsor_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role), sponsor:sponsors(id,name)')
        .order('due_date', { ascending: true })
    : { data: null }

  return (
    <PortfolioClient
      portfolio={portfolio as Portfolio}
      portfolioLabel={PORTFOLIO_LABELS[portfolio as Portfolio]}
      members={(members ?? []) as Profile[]}
      tasks={tasks ?? []}
      eventTasks={(eventTasks ?? []) as any}
      sponsorTasks={(sponsorTasks ?? []) as any}
      currentProfile={profile as Profile}
    />
  )
}
