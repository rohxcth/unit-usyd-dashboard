import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CheckSquare, CalendarDays, BookOpen, Users, TrendingUp, Clock } from 'lucide-react'
import { formatDate, getInitials, getRoleLabel, STATUS_CONFIG, PORTFOLIO_COLORS } from '@/lib/utils'
import { type Portfolio, PORTFOLIO_LABELS } from '@/types'
import Link from 'next/link'
import { format } from 'date-fns'
import { StatusChartCard } from './dashboard-charts'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const today = format(new Date(), 'yyyy-MM-dd')

  const [
    { data: profile },
    { data: tasks },
    { data: events },
    { data: activeEvents },
    { data: meetings },
    { count: totalTasks },
    { count: totalMembers },
    { data: chartTasks },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('tasks').select('*, assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url)').eq('assigned_to', user.id).order('status', { ascending: true }).order('due_date', { ascending: true }),
    supabase.from('events').select('*').gte('event_date', today).order('event_date').limit(3),
    supabase.from('events').select('id, name, event_date, event_tasks(id, action_item, status, deadline, portfolio, assigned_to, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url))').gte('event_date', today).order('event_date').limit(3),
    supabase.from('meetings').select('*').gte('meeting_date', today).order('meeting_date').limit(3),
    supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('assigned_to', user.id).neq('status', 'completed'),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('tasks').select('status, portfolio'),
  ])

  if (!profile) redirect('/login')

  const statusData = [
    { name: 'Outstanding', value: chartTasks?.filter((t) => t.status !== 'completed').length ?? 0 },
    { name: 'Completed', value: chartTasks?.filter((t) => t.status === 'completed').length ?? 0 },
  ]


  const greeting = (() => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  })()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#343C6A]">
          {greeting}, {profile.full_name?.split(' ')[0]}
        </h1>
        <p className="text-[#718EBF] mt-1 text-sm">
          {format(new Date(), 'EEEE, d MMMM yyyy')} · {getRoleLabel(profile.role, profile.email)}
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="My open tasks" value={totalTasks ?? 0} icon={<CheckSquare className="h-5 w-5" />} color="bg-[#FFE0EB]" textColor="text-[#FF4B4A]" href="/tasks" gradient="linear-gradient(135deg, #ffffff 0%, #fff0f4 100%)" />
        <StatCard title="Upcoming events" value={events?.length ?? 0} icon={<BookOpen className="h-5 w-5" />} color="bg-[#DCF5F1]" textColor="text-[#16DBAA]" href="/events" gradient="linear-gradient(135deg, #ffffff 0%, #edfaf6 100%)" />
        <StatCard title="Meetings" value={meetings?.length ?? 0} icon={<CalendarDays className="h-5 w-5" />} color="bg-[#E8F4FB]" textColor="text-[#0070A2]" href="/meetings" gradient="linear-gradient(135deg, #ffffff 0%, #eaf5fc 100%)" />
        <StatCard title="Team members" value={totalMembers ?? 0} icon={<Users className="h-5 w-5" />} color="bg-[#FFF5D9]" textColor="text-[#FFBB38]" href="/people" gradient="linear-gradient(135deg, #ffffff 0%, #fffbec 100%)" />
      </div>

      {/* Main 3-col grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left 2/3: chart + my tasks */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <StatusChartCard statusData={statusData} />

          {/* My tasks — all, complete + incomplete */}
          <Card className="flex-1 flex flex-col border-t-[3px] border-t-[#0070A2]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">My tasks</CardTitle>
                <Link href="/tasks" className="text-xs text-[#0070A2] font-medium hover:underline">View all →</Link>
              </div>
            </CardHeader>
            <CardContent className="pt-0 flex-1">
              {!tasks?.length ? (
                <div className="text-center py-8 text-[#718EBF] text-sm">
                  <TrendingUp className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                  No tasks assigned to you yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-50">
                  {tasks.map((task) => {
                    const portColors = PORTFOLIO_COLORS[task.portfolio as Portfolio]
                    const done = task.status === 'completed'
                    const statusCfg = STATUS_CONFIG[task.status as keyof typeof STATUS_CONFIG]
                    return (
                      <div key={task.id} className={`py-3 flex items-start gap-3 ${done ? 'opacity-50' : ''}`}>
                        <div className={`mt-0.5 h-2 w-2 rounded-full flex-shrink-0 ${portColors.dot}`} />
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-medium truncate ${done ? 'line-through text-slate-400' : 'text-[#343C6A]'}`}>{task.title}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg.bg} ${statusCfg.text}`}>
                              {statusCfg.label}
                            </span>
                            {task.due_date && (
                              <span className="text-xs text-[#718EBF] flex items-center gap-1">
                                <Clock className="h-3 w-3" />{formatDate(task.due_date)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right 1/3: active events + upcoming events + meetings */}
        <div className="flex flex-col gap-6">
          {/* Active events */}
          {activeEvents && activeEvents.some((e) => (e.event_tasks as any[])?.length > 0) && (
            <Card className="border-t-[3px] border-t-[#16DBAA]">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Active events</CardTitle>
                  <Link href="/events" className="text-xs text-[#0070A2] font-medium hover:underline">View all →</Link>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-4">
                {activeEvents.filter((e) => (e.event_tasks as any[])?.length > 0).map((event) => {
                  const evtTasks = (event.event_tasks as any[]) ?? []
                  const completed = evtTasks.filter((t) => t.status === 'completed').length
                  const progress = evtTasks.length > 0 ? Math.round((completed / evtTasks.length) * 100) : 0
                  return (
                    <Link key={event.id} href={`/events/${event.id}`} className="block">
                      <div className="rounded-xl border border-slate-100 p-3 hover:border-slate-200 hover:bg-slate-50 transition-all">
                        <p className="text-sm font-semibold text-[#343C6A] truncate">{event.name}</p>
                        <p className="text-xs text-[#718EBF] mt-0.5 mb-2">{format(new Date(event.event_date), 'dd MMM yyyy')}</p>
                        {/* Outstanding tasks */}
                        <div className="space-y-1.5 mb-2">
                          {evtTasks.filter((t: any) => t.status !== 'completed').slice(0, 3).map((task: any) => {
                            const statusCfg = STATUS_CONFIG[task.status as keyof typeof STATUS_CONFIG]
                            return (
                              <div key={task.id} className="flex items-center gap-2">
                                <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${statusCfg.bg} ${statusCfg.text}`}>
                                  {statusCfg.label}
                                </span>
                                <span className="text-xs text-[#343C6A] truncate flex-1">{task.action_item}</span>
                                {task.assignee && (
                                  <Avatar className="h-5 w-5 flex-shrink-0">
                                    <AvatarImage src={task.assignee.avatar_url ?? undefined} />
                                    <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
                                  </Avatar>
                                )}
                              </div>
                            )
                          })}
                          {evtTasks.filter((t: any) => t.status !== 'completed').length > 3 && (
                            <p className="text-xs text-slate-400">+{evtTasks.filter((t: any) => t.status !== 'completed').length - 3} more outstanding</p>
                          )}
                        </div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-[#718EBF]">Progress</span>
                          <span className="text-xs font-semibold text-[#343C6A]">{completed}/{evtTasks.length}</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#0070A2] rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </CardContent>
            </Card>
          )}

          {/* Upcoming events */}
          <Card className="border-t-[3px] border-t-[#FF4B4A]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Upcoming events</CardTitle>
                <Link href="/events" className="text-xs text-[#0070A2] font-medium hover:underline">View all →</Link>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {!events?.length ? (
                <p className="text-sm text-[#718EBF] py-4 text-center">No upcoming events</p>
              ) : (
                <div className="space-y-2">
                  {events.map((event) => (
                    <Link key={event.id} href={`/events/${event.id}`} className="block">
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F5F7FA] hover:bg-[#E8F4FB] transition-colors">
                        <div className="text-center min-w-[32px]">
                          <div className="text-xs text-[#718EBF] uppercase font-medium leading-none">{format(new Date(event.event_date), 'MMM')}</div>
                          <div className="text-base font-bold text-[#343C6A] leading-tight">{format(new Date(event.event_date), 'd')}</div>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#343C6A] truncate">{event.name}</p>
                          {event.location && <p className="text-xs text-[#718EBF] truncate">{event.location}</p>}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Upcoming meetings */}
          <Card className="border-t-[3px] border-t-[#FFBB38]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Upcoming meetings</CardTitle>
                <Link href="/meetings" className="text-xs text-[#0070A2] font-medium hover:underline">View all →</Link>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {!meetings?.length ? (
                <p className="text-sm text-[#718EBF] py-4 text-center">No upcoming meetings</p>
              ) : (
                <div className="space-y-2">
                  {meetings.map((m) => (
                    <div key={m.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors">
                      <div className="h-8 w-8 rounded-lg bg-[#E8F4FB] flex items-center justify-center flex-shrink-0">
                        <CalendarDays className="h-4 w-4 text-[#0070A2]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#343C6A] truncate">{m.title}</p>
                        <p className="text-xs text-[#718EBF]">{formatDate(m.meeting_date)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function StatCard({ title, value, icon, color, textColor, href, alert, gradient }: {
  title: string; value: number; icon: React.ReactNode
  color: string; textColor: string; href: string; alert?: boolean; gradient?: string
}) {
  return (
    <Link href={href}>
      <Card className={`hover:shadow-md transition-all duration-150 cursor-pointer ${alert ? 'ring-2 ring-amber-300' : ''}`} style={gradient ? { background: gradient } : undefined}>
        <CardContent className="p-3 sm:p-5">
          <div className={`inline-flex h-9 w-9 sm:h-12 sm:w-12 items-center justify-center rounded-full ${color} ${textColor} mb-2 sm:mb-4`}>
            {icon}
          </div>
          <div className="text-xs text-[#718EBF] font-medium mb-0.5">{title}</div>
          <div className="text-xl sm:text-2xl font-bold text-[#343C6A]">{value}</div>
        </CardContent>
      </Card>
    </Link>
  )
}
