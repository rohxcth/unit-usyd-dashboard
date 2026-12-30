import Link from 'next/link'
import { AlertCircle, BookOpen, CalendarDays, CheckSquare, Clock, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { QuickAdd } from '@/components/tasks/task-form'
import { TaskList } from '@/components/tasks/task-list'
import { StatusChartCard } from './dashboard-charts'
import { FollowUps } from './follow-ups'
import { loadMyEventTasks, loadSession, loadTasks } from '@/lib/session'
import { canSeeSponsors, fmtDay, fmtTime, isOverdue, isPresident, meetingMembers, taskPeople, today } from '@/lib/org'
import { hasAction, type Sponsor } from '@/lib/sponsors'
import { CATEGORIES, type Category } from '@/lib/events'
import { getRoleLabel } from '@/lib/utils'
import type { Meeting, TaskStatus } from '@/types'

export default async function DashboardPage() {
  const session = await loadSession(), { supabase, me, people } = session
  const t = today()
  const [tasks, eventTasks, { data: events }, { data: meetingRows }, { data: firms }] = await Promise.all([
    loadTasks(session), loadMyEventTasks(session),
    supabase.from('events').select('id,name,event_date,location,tbc,category,event_tasks(status)').gte('event_date', t).order('event_date'),
    supabase.from('meetings').select('*').gte('meeting_date', t).order('meeting_date'),
    canSeeSponsors(me) ? supabase.from('sponsors').select('*').eq('owner_id', me.id) : Promise.resolve({ data: [] }),
  ])
  const mine = [...tasks.filter((x) => taskPeople(x, people).includes(me.id)), ...eventTasks]
  const open = mine.filter((x) => x.status !== 'completed'), doneCount = mine.length - open.length
  // The President follows urgent work across every portfolio, not only their own.
  const urgent = isPresident(me) ? tasks.filter((x) => x.priority === 'high' && x.status !== 'completed' && !taskPeople(x, people).includes(me.id)) : []
  const overdue = open.filter(isOverdue).length, dueToday = open.filter((x) => x.due_date === t).length
  const meetings = ((meetingRows ?? []) as Meeting[]).filter((m) => m.attendee_ids.length ? m.attendee_ids.includes(me.id) : meetingMembers(m.group_key, people).some((p) => p.id === me.id))
  const followUps = ((firms ?? []) as Sponsor[]).filter(hasAction).sort((a, b) => (a.follow_up_date ?? '9').localeCompare(b.follow_up_date ?? '9'))
  const hour = Number(new Date().toLocaleString('en-AU', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Australia/Sydney' }))
  const visibleOpen = tasks.filter((x) => x.status !== 'completed').length

  const stats = [
    { title: 'My open tasks', value: open.length, icon: CheckSquare, tint: 'bg-brand text-white', href: '/tasks' },
    { title: 'Overdue', value: overdue, icon: AlertCircle, tint: 'bg-bad text-white', href: '/tasks', alert: overdue > 0 },
    { title: 'Due today', value: dueToday, icon: Clock, tint: 'bg-amber text-ink', href: '/tasks' },
    { title: 'Upcoming events', value: events?.length ?? 0, icon: BookOpen, tint: 'bg-good-fill text-white', href: '/events' },
    { title: 'My meetings', value: meetings.length, icon: CalendarDays, tint: 'bg-brand text-white', href: '/meetings' },
    { title: 'Team members', value: people.filter((p) => p.status === 'active').length, icon: Users, tint: 'bg-navy text-white', href: '/people' },
  ]
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, {me.full_name?.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-muted">{fmtDay(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {getRoleLabel(me.role, me.email)}</p>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(({ title, value, icon: Icon, tint, href, alert }) => (
          <Link key={title} href={href}><Card className="h-full p-4 transition-shadow hover:shadow-md">
            <span className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full ${tint}`}><Icon className="h-4 w-4" /></span>
            <span className="block text-xs font-medium text-muted">{title}</span>
            <span className={`block text-2xl font-bold ${alert ? 'text-bad' : 'text-ink'}`}>{value}</span>
          </Card></Link>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {urgent.length > 0 && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">High priority, other people&apos;s tasks <span className="text-xs font-normal text-muted">{urgent.length} open</span></CardTitle></CardHeader>
              <CardContent><TaskList tasks={urgent} me={me} people={people} empty="" /></CardContent>
            </Card>
          )}
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">My tasks {doneCount > 0 && <span className="text-xs font-normal text-muted">{doneCount} done</span>}</CardTitle>
              <Link href="/tasks" className="text-xs font-medium text-link hover:underline">View all</Link>
            </CardHeader>
            <CardContent className="space-y-4">
              <QuickAdd me={me} />
              <TaskList tasks={open} me={me} people={people} empty="You're all clear. Nothing assigned to you right now." />
            </CardContent>
          </Card>
          {followUps.length > 0 && <FollowUps firms={followUps} />}
        </div>
        <div className="space-y-6">
          <StatusChartCard statusData={[{ name: 'Open', value: visibleOpen }, { name: 'Done', value: tasks.length - visibleOpen }]} />
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-3"><CardTitle className="text-base">Upcoming events</CardTitle><Link href="/events" className="text-xs font-medium text-link hover:underline">View all</Link></CardHeader>
            <CardContent className="space-y-2">
              {!events?.length ? <p className="py-3 text-center text-sm text-muted">No upcoming events</p> : events.slice(0, 3).map((e) => {
                const list = e.event_tasks as { status: TaskStatus }[], done = list.filter((x) => x.status === 'completed').length
                return (
                  <Link key={e.id} href={`/events/${e.id}`} className={`block rounded-xl border-l-4 bg-page p-3 hover:bg-tint ${CATEGORIES[e.category as Category]?.edge ?? 'border-l-line-strong'}`}>
                    <span className="block truncate text-sm font-semibold text-ink">{e.name}</span>
                    <span className="block text-xs text-muted">{[CATEGORIES[e.category as Category]?.label, fmtDay(e.event_date), e.tbc && 'date TBC', e.location, list.length > 0 && `${done}/${list.length} tasks done`].filter(Boolean).join(' · ')}</span>
                    {list.length > 0 && <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white"><span className="block h-full rounded-full bg-brand" style={{ width: `${(done / list.length) * 100}%` }} /></span>}
                  </Link>
                )
              })}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-3"><CardTitle className="text-base">My upcoming meetings</CardTitle><Link href="/meetings" className="text-xs font-medium text-link hover:underline">View all</Link></CardHeader>
            <CardContent>
              {!meetings.length ? <p className="py-3 text-center text-sm text-muted">No upcoming meetings</p> : meetings.slice(0, 3).map((m) => (
                <Link key={m.id} href={`/meetings/${m.id}`} className="block rounded-xl p-2.5 hover:bg-page">
                  <span className="block truncate text-sm font-medium text-ink">{m.title}</span>
                  <span className="text-xs text-muted">{[fmtDay(m.meeting_date), fmtTime(m.meeting_time), m.location].filter(Boolean).join(' · ')}</span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
