'use client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CheckSquare, Clock, Users } from 'lucide-react'
import { cn, formatDate, getInitials, getRoleLabel, PORTFOLIO_COLORS, STATUS_CONFIG } from '@/lib/utils'
import { PORTFOLIO_LABELS, type Portfolio, type TaskStatus } from '@/types'
import type { Profile } from '@/types'
import Link from 'next/link'
import { format } from 'date-fns'

type PortfolioTask = {
  id: string; title: string; notes: string | null; status: TaskStatus
  due_date: string | null; assigned_to: string | null; is_private?: boolean
  assignee?: Profile | null
}

type PortfolioEventTask = {
  id: string; action_item: string; status: TaskStatus; deadline: string | null
  assigned_to: string | null; assignee?: Profile | null
  event: { id: string; name: string; event_date: string } | null
}

type PortfolioSponsorTask = {
  id: string; title: string; status: 'not_started' | 'completed'; due_date: string | null
  assigned_to: string | null; assignee?: Profile | null
  sponsor: { id: string; name: string } | null
}

const PORTFOLIO_ACCENT: Record<Portfolio, { bg: string; text: string; bar: string; header: string }> = {
  marketing:    { bg: 'bg-[#FFE0EB]', text: 'text-[#FF4B4A]', bar: 'bg-[#FF4B4A]', header: 'from-[#FF4B4A] to-[#FF7A7A]' },
  sponsorship:  { bg: 'bg-[#FFF5D9]', text: 'text-[#FFBB38]', bar: 'bg-[#FFBB38]', header: 'from-[#FFBB38] to-[#FFD07A]' },
  events:       { bg: 'bg-[#E8EDFF]', text: 'text-[#1814F3]', bar: 'bg-[#1814F3]', header: 'from-[#4D7EF7] to-[#93B5FC]' },
  publications: { bg: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]', bar: 'bg-[#16DBAA]', header: 'from-[#16DBAA] to-[#5EE8CC]' },
  core:         { bg: 'bg-[#E8EDFF]', text: 'text-[#718EBF]', bar: 'bg-[#718EBF]', header: 'from-[#718EBF] to-[#A0B4D4]' },
}

export function PortfolioClient({ portfolio, portfolioLabel, members, tasks, eventTasks, sponsorTasks = [], currentProfile }: {
  portfolio: Portfolio
  portfolioLabel: string
  members: Profile[]
  tasks: PortfolioTask[]
  eventTasks: PortfolioEventTask[]
  sponsorTasks?: PortfolioSponsorTask[]
  currentProfile: Profile
}) {
  const accent = PORTFOLIO_ACCENT[portfolio]
  const portColors = PORTFOLIO_COLORS[portfolio]

  const completedTasks = tasks.filter((t) => t.status === 'completed').length
  const outstandingTasks = tasks.filter((t) => t.status !== 'completed').length
  const totalTasks = tasks.length
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  const completedEventTasks = eventTasks.filter((t) => t.status === 'completed').length
  const outstandingEventTasks = eventTasks.filter((t) => t.status !== 'completed').length
  const totalEventTasks = eventTasks.length

  // Group event tasks by event
  const eventGroups: Record<string, { event: PortfolioEventTask['event']; tasks: PortfolioEventTask[] }> = {}
  eventTasks.forEach((t) => {
    const key = t.event?.id ?? 'unlinked'
    if (!eventGroups[key]) eventGroups[key] = { event: t.event, tasks: [] }
    eventGroups[key].tasks.push(t)
  })

  // Group sponsor tasks by sponsor
  const sponsorGroups: Record<string, { sponsor: PortfolioSponsorTask['sponsor']; tasks: PortfolioSponsorTask[] }> = {}
  sponsorTasks.forEach((t) => {
    const key = t.sponsor?.id ?? 'unlinked'
    if (!sponsorGroups[key]) sponsorGroups[key] = { sponsor: t.sponsor, tasks: [] }
    sponsorGroups[key].tasks.push(t)
  })
  const completedSponsorTasks = sponsorTasks.filter((t) => t.status === 'completed').length
  const totalSponsorTasks = sponsorTasks.length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`bg-gradient-to-br ${accent.header} rounded-2xl p-6 text-white`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-white/70 mb-1">Portfolio</p>
            <h1 className="text-2xl font-bold">{portfolioLabel}</h1>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold">{members.length}</div>
              <div className="text-xs text-white/70">Members</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{outstandingTasks}</div>
              <div className="text-xs text-white/70">Outstanding</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{completedTasks}</div>
              <div className="text-xs text-white/70">Completed</div>
            </div>
          </div>
        </div>
        {totalTasks > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-1.5 text-sm">
              <span className="text-white/70">Task progress</span>
              <span className="font-semibold">{progress}%</span>
            </div>
            <div className="h-2 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: tasks */}
        <div className="lg:col-span-2 space-y-6">

          {/* General tasks */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Tasks</CardTitle>
                <span className="text-xs text-[#718EBF]">{completedTasks}/{totalTasks} done</span>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {tasks.length === 0 ? (
                <p className="text-sm text-slate-300 text-center py-6">No tasks</p>
              ) : (
                <div className="divide-y divide-slate-50">
                  {tasks.map((task) => {
                    const done = task.status === 'completed'
                    const statusCfg = STATUS_CONFIG[task.status === 'in_progress' ? 'not_started' : task.status]
                    return (
                      <div key={task.id} className={cn('py-3 flex items-start gap-3', done && 'opacity-50')}>
                        <div className="min-w-0 flex-1">
                          <p className={cn('text-sm font-medium text-[#343C6A]', done && 'line-through text-slate-400')}>{task.title}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg.bg} ${statusCfg.text}`}>{statusCfg.label}</span>
                            {task.due_date && (
                              <span className="text-xs text-[#718EBF] flex items-center gap-1">
                                <Clock className="h-3 w-3" />{formatDate(task.due_date)}
                              </span>
                            )}
                            {task.is_private && <span className="text-xs text-slate-300">Private</span>}
                          </div>
                        </div>
                        {task.assignee && (
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={task.assignee.avatar_url ?? undefined} />
                              <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
                            </Avatar>
                            <span className="text-xs text-[#718EBF] hidden sm:block">{task.assignee.full_name}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Sponsor tasks grouped by firm */}
          {totalSponsorTasks > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Sponsor tasks</CardTitle>
                  <span className="text-xs text-[#718EBF]">{completedSponsorTasks}/{totalSponsorTasks} done</span>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-4">
                {Object.values(sponsorGroups).map(({ sponsor, tasks: stasks }) => {
                  const sDone = stasks.filter((t) => t.status === 'completed').length
                  const sProgress = stasks.length > 0 ? Math.round((sDone / stasks.length) * 100) : 0
                  return (
                    <div key={sponsor?.id ?? 'unlinked'} className="rounded-xl border border-slate-100 p-3">
                      {sponsor && (
                        <Link href={`/sponsors/${sponsor.id}`} className="block mb-2">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-semibold text-[#343C6A] hover:text-[#1814F3] transition-colors">{sponsor.name}</p>
                            <span className="text-xs text-[#718EBF]">{sDone}/{stasks.length}</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                            <div className={`h-full ${accent.bar} rounded-full`} style={{ width: `${sProgress}%` }} />
                          </div>
                        </Link>
                      )}
                      <div className="divide-y divide-slate-50">
                        {stasks.map((task) => {
                          const done = task.status === 'completed'
                          const statusCfg = STATUS_CONFIG['not_started']
                          return (
                            <div key={task.id} className={cn('py-2.5 flex items-center gap-3', done && 'opacity-50')}>
                              <div className="min-w-0 flex-1">
                                <p className={cn('text-sm text-[#343C6A]', done && 'line-through text-slate-400')}>{task.title}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  {!done && <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${statusCfg.bg} ${statusCfg.text}`}>{statusCfg.label}</span>}
                                  {task.due_date && <span className="text-xs text-[#718EBF]">{formatDate(task.due_date)}</span>}
                                </div>
                              </div>
                              {task.assignee && (
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  <Avatar className="h-5 w-5">
                                    <AvatarImage src={task.assignee.avatar_url ?? undefined} />
                                    <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
                                  </Avatar>
                                  <span className="text-xs text-[#718EBF] hidden sm:block">{task.assignee.full_name}</span>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}

          {/* Event tasks grouped by event */}
          {totalEventTasks > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Event tasks</CardTitle>
                  <span className="text-xs text-[#718EBF]">{completedEventTasks}/{totalEventTasks} done</span>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-4">
                {Object.values(eventGroups).map(({ event, tasks: etasks }) => {
                  const eDone = etasks.filter((t) => t.status === 'completed').length
                  const eProgress = etasks.length > 0 ? Math.round((eDone / etasks.length) * 100) : 0
                  return (
                    <div key={event?.id ?? 'unlinked'} className="rounded-xl border border-slate-100 p-3">
                      {event && (
                        <Link href={`/events/${event.id}`} className="block mb-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-semibold text-[#343C6A] hover:text-[#1814F3] transition-colors">{event.name}</p>
                              <p className="text-xs text-[#718EBF]">{format(new Date(event.event_date), 'dd MMM yyyy')}</p>
                            </div>
                            <span className="text-xs text-[#718EBF]">{eDone}/{etasks.length}</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                            <div className={`h-full ${accent.bar} rounded-full`} style={{ width: `${eProgress}%` }} />
                          </div>
                        </Link>
                      )}
                      <div className="divide-y divide-slate-50">
                        {etasks.map((task) => {
                          const done = task.status === 'completed'
                          const statusCfg = STATUS_CONFIG[task.status === 'in_progress' ? 'not_started' : task.status]
                          return (
                            <div key={task.id} className={cn('py-2.5 flex items-center gap-3', done && 'opacity-50')}>
                              <div className="min-w-0 flex-1">
                                <p className={cn('text-sm text-[#343C6A]', done && 'line-through text-slate-400')}>{task.action_item}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${statusCfg.bg} ${statusCfg.text}`}>{statusCfg.label}</span>
                                  {task.deadline && <span className="text-xs text-[#718EBF]">{formatDate(task.deadline)}</span>}
                                </div>
                              </div>
                              {task.assignee && (
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  <Avatar className="h-5 w-5">
                                    <AvatarImage src={task.assignee.avatar_url ?? undefined} />
                                    <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
                                  </Avatar>
                                  <span className="text-xs text-[#718EBF] hidden sm:block">{task.assignee.full_name}</span>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: team members */}
        <div>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#718EBF]" />
                <CardTitle className="text-base">Team ({members.length})</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {members.length === 0 ? (
                <p className="text-sm text-slate-300 text-center py-4">No members assigned</p>
              ) : (
                members.map((m) => {
                  const memberTasks = tasks.filter((t) => t.assigned_to === m.id)
                  const memberDone = memberTasks.filter((t) => t.status === 'completed').length
                  const memberProgress = memberTasks.length > 0 ? Math.round((memberDone / memberTasks.length) * 100) : null
                  return (
                    <div key={m.id} className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F5F7FA] transition-colors">
                      <Avatar className="h-8 w-8 flex-shrink-0">
                        <AvatarImage src={m.avatar_url ?? undefined} />
                        <AvatarFallback className="text-xs">{getInitials(m.full_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-[#343C6A] truncate">{m.full_name}</span>
                          {m.id === currentProfile.id && <span className="text-xs bg-[#E8EDFF] text-[#1814F3] px-1.5 py-0.5 rounded-full">You</span>}
                        </div>
                        <p className="text-xs text-[#718EBF]">{getRoleLabel(m.role)}</p>
                        {memberProgress !== null && (
                          <div className="mt-1.5">
                            <div className="flex items-center justify-between text-xs text-[#718EBF] mb-1">
                              <span>{memberDone}/{memberTasks.length} tasks</span>
                              <span>{memberProgress}%</span>
                            </div>
                            <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full ${accent.bar} rounded-full`} style={{ width: `${memberProgress}%` }} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
