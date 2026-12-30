import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { MeetingList, NewMeeting } from '@/components/meetings/meeting-list'
import { loadSession, loadTasks } from '@/lib/session'
import { UNIT, meetingGroupsFor, taskInUnit, visibleUnits, type UnitId, today, fmtDay } from '@/lib/org'
import { cn } from '@/lib/utils'
import { PortfolioTasks } from '../portfolio-tasks'
import type { Meeting, MeetingGroup, Portfolio, TaskStatus } from '@/types'

export default async function PortfolioPage({ params, searchParams }: {
  params: Promise<{ portfolio: string }>; searchParams: Promise<{ tab?: string; team?: string }>
}) {
  const { portfolio } = await params, { tab, team } = await searchParams
  // Marketing and Publications now sit inside Operations.
  if (portfolio === 'marketing' || portfolio === 'publications') redirect(`/portfolios/operations?team=${portfolio}`)

  const session = await loadSession(), { supabase, me, people } = session
  const isCoreSpace = portfolio === 'core'
  const groups = meetingGroupsFor(me)
  if (isCoreSpace ? !groups.includes('core') : !(portfolio in UNIT) || !visibleUnits(me).includes(portfolio as UnitId)) notFound()

  const hasMeetings = groups.includes(portfolio as MeetingGroup)
  const showMeetings = isCoreSpace || (tab === 'meetings' && hasMeetings)
  const [tasks, { data: meetingRows }, { data: checklist }] = await Promise.all([
    loadTasks(session),
    showMeetings ? supabase.from('meetings').select('*').eq('group_key', portfolio) : Promise.resolve({ data: [] }),
    isCoreSpace || !UNIT[portfolio as UnitId].teams.length ? Promise.resolve({ data: [] })
      : supabase.from('events').select('id,name,event_date,event_tasks(status,portfolio)').gte('event_date', today()).order('event_date'),
  ])
  const meetings = (meetingRows ?? []) as Meeting[]

  // This team's share of each upcoming event's tracker.
  const events = ((checklist ?? []) as { id: string; name: string; event_date: string; event_tasks: { status: TaskStatus; portfolio: Portfolio }[] }[]).map((e) => {
    const own = e.event_tasks.filter((x) => UNIT[portfolio as UnitId].teams.includes(x.portfolio))
    return { ...e, total: own.length, done: own.filter((x) => x.status === 'completed').length }
  }).filter((e) => e.total > 0)

  const tabs = isCoreSpace ? [] : [
    { href: `/portfolios/${portfolio}`, label: 'People & tasks', on: !showMeetings },
    ...(hasMeetings ? [{ href: `/portfolios/${portfolio}?tab=meetings`, label: 'Meetings', on: showMeetings }] : []),
    ...(portfolio === 'sponsorship' ? [{ href: '/sponsors', label: 'Sponsor tracker', on: false }] : []),
  ]
  return (
    <div className="space-y-5">
      {tabs.length > 1 && (
        <nav aria-label="Portfolio sections" className="inline-flex rounded-lg bg-page p-0.5">
          {tabs.map((t) => <Link key={t.label} href={t.href} aria-current={t.on ? 'page' : undefined}
            className={cn('rounded-md px-3 py-1.5 text-sm font-semibold', t.on ? 'bg-white text-link shadow-sm' : 'text-muted hover:text-ink')}>{t.label}</Link>)}
        </nav>
      )}
      {showMeetings ? <>
        <NewMeeting groups={[portfolio as MeetingGroup]} people={people} meetings={meetings} />
        <MeetingList meetings={meetings} tasks={tasks} empty="No meetings yet. Create the first one to set an agenda, take notes and assign actionables." />
      </> : <>
        <PortfolioTasks key={team ?? ''} unit={portfolio as UnitId} team={team as Portfolio | undefined} me={me} people={people}
          tasks={tasks.filter((t) => taskInUnit(t, portfolio as UnitId, people))} />
        {events.length > 0 && (
          <Card className="p-5">
            <h2 className="mb-3 text-base font-semibold text-ink">Event checklists</h2>
            <ul className="space-y-2">{events.map((e) => (
              <li key={e.id}><Link href={`/events/${e.id}?tab=tracker`} className="flex items-center gap-3 text-sm text-ink hover:text-link">
                <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span><span className="text-xs text-muted">{fmtDay(e.event_date)}</span><span className="w-20 text-right text-xs text-muted">{e.done}/{e.total} done</span>
              </Link></li>))}
            </ul>
          </Card>
        )}
      </>}
    </div>
  )
}
