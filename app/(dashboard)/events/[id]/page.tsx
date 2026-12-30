import { notFound } from 'next/navigation'
import { EventDetailClient } from './event-detail-client'
import { loadSession } from '@/lib/session'
import { canSeeSponsors, isCorePerson } from '@/lib/org'
import type { BudgetLine, EventFirm } from '@/lib/events'
import { canAssignTasks, type Event, type EventTask } from '@/types'

export default async function EventDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams])
  const { supabase, me, people } = await loadSession()
  const canManage = canAssignTasks(me.role), core = isCorePerson(me)
  const none = Promise.resolve({ data: [] })
  // Budgets are for directors and core exec, and treasury figures for core exec only. The database enforces both.
  const [{ data: event }, { data: tasks }, { data: firms }, { data: budget }, { data: plan }, { data: entries }, { data: sponsors }] = await Promise.all([
    supabase.from('events').select('*').eq('id', id).maybeSingle(),
    supabase.from('event_tasks').select('*').eq('event_id', id).order('position').order('deadline').order('created_at'),
    supabase.from('event_sponsors').select('*').eq('event_id', id).order('created_at').order('firm'),
    canManage ? supabase.from('event_budget').select('*').eq('event_id', id).order('created_at') : none,
    core ? supabase.from('finance_plan').select('amount').eq('event_id', id) : none,
    core ? supabase.from('finance_entries').select('amount').eq('event_id', id) : none,
    canManage && canSeeSponsors(me) ? supabase.from('sponsors').select('id,name').order('name') : none,
  ])
  if (!event) notFound()
  const sum = (rows: { amount: number }[] | null) => (rows ?? []).reduce((n, r) => n + Number(r.amount), 0)
  return (
    <EventDetailClient event={event as Event} tasks={(tasks ?? []) as EventTask[]} firms={(firms ?? []) as EventFirm[]} budget={(budget ?? []).map((b) => ({ ...b, amount: Number(b.amount) })) as BudgetLine[]}
      treasury={core ? { plan: plan?.length ? sum(plan) : null, out: -sum((entries ?? []).filter((e) => e.amount < 0)), in: sum((entries ?? []).filter((e) => e.amount > 0)) } : null}
      sponsors={(sponsors ?? []) as { id: string; name: string }[]} people={people} me={me} canManage={canManage} startTab={tab === 'tracker' ? 'tracker' : 'overview'} />
  )
}
