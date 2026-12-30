// Who belongs where, and who can do what. The database enforces the same rules
// (supabase/migrations/002_hub_features.sql); these copies only decide what to show.
import type { MeetingGroup, Portfolio, Profile, Task, TaskPriority, TaskStatus } from '@/types'

export type UnitId = 'sponsorship' | 'events' | 'operations' | 'treasurer' | 'secretary'

export interface Unit { id: UnitId; name: string; color: string; officer?: boolean; teams: Portfolio[] }

export const UNITS: Unit[] = [
  { id: 'sponsorship', name: 'Sponsorship', color: '#F0A000', teams: ['sponsorship'] },
  { id: 'events', name: 'Events', color: '#0073A6', teams: ['events'] },
  { id: 'operations', name: 'Operations', color: '#D1373A', teams: ['marketing', 'publications'] },
  { id: 'treasurer', name: 'Treasurer', color: '#5B7A8C', officer: true, teams: [] },
  { id: 'secretary', name: 'Secretary', color: '#7A6BC0', officer: true, teams: [] },
]
export const UNIT = Object.fromEntries(UNITS.map((u) => [u.id, u])) as Record<UnitId, Unit>
export const TEAM_NAME: Partial<Record<Portfolio, string>> = { marketing: 'Marketing', publications: 'Publications', sponsorship: 'Sponsorship', events: 'Events' }

export const MEETING_GROUPS: Record<MeetingGroup, { name: string; color: string }> = {
  core: { name: 'Core exec', color: '#004D6F' },
  sponsorship: { name: 'Sponsorship', color: '#F0A000' },
  events: { name: 'Events', color: '#0073A6' },
  operations: { name: 'Operations', color: '#D1373A' },
}

export const STATUSES: [TaskStatus, string][] = [
  ['not_started', 'To do'], ['in_progress', 'In progress'], ['waiting', 'Waiting on someone'], ['completed', 'Done'],
]
export const PRIORITIES: [TaskPriority, string][] = [['high', 'High'], ['med', 'Medium'], ['low', 'Low']]
const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, med: 1, low: 2 }

export type Person = Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'email' | 'role' | 'portfolio' | 'status' | 'extra_access'>

export const isPresident = (p: Person) => p.role === 'president'
export const isVp = (p: Person) => p.role === 'vp_externals' || p.role === 'vp_internals' || p.role === 'vp_operations'
export const isCorePerson = (p: Person) => isPresident(p) || isVp(p) || p.role === 'treasurer' || p.role === 'secretary'

export function unitOf(p: Person): UnitId | null {
  switch (p.role) {
    case 'vp_externals': case 'sponsorship_director': return 'sponsorship'
    case 'vp_internals': case 'events_director': return 'events'
    case 'vp_operations': case 'marketing_director': case 'publications_director': return 'operations'
    case 'treasurer': return 'treasurer'
    case 'secretary': return 'secretary'
    case 'subcommittee':
      if (p.portfolio === 'marketing' || p.portfolio === 'publications') return 'operations'
      if (p.portfolio === 'sponsorship' || p.portfolio === 'events') return p.portfolio
  }
  return null
}

export const canSeeSponsors = (p: Person) =>
  isPresident(p) || unitOf(p) === 'sponsorship' || !!p.extra_access?.includes('sponsorship')

/** Portfolio pages this person can open. */
export function visibleUnits(p: Person): UnitId[] {
  if (isPresident(p)) return UNITS.map((u) => u.id)
  const own = unitOf(p)
  const out: UnitId[] = own ? [own] : []
  if (p.extra_access?.includes('sponsorship') && own !== 'sponsorship') out.push('sponsorship')
  return out
}

export function meetingGroupsFor(p: Person): MeetingGroup[] {
  if (isPresident(p)) return ['core', 'sponsorship', 'events', 'operations']
  const u = unitOf(p)
  const out: MeetingGroup[] = isCorePerson(p) ? ['core'] : []
  if (u === 'sponsorship' || u === 'events' || u === 'operations') out.push(u)
  return out
}

export function meetingMembers(group: MeetingGroup, people: Person[]) {
  return people.filter((p) => p.status === 'active' && (isPresident(p) || (group === 'core' ? isCorePerson(p) : unitOf(p) === group)))
}

export function unitPeople(unit: UnitId, people: Person[]) {
  const all = people.filter((p) => p.status === 'active' && unitOf(p) === unit)
  return UNIT[unit].officer ? { leads: all, team: [] as Person[] } : { leads: all.filter(isVp), team: all.filter((p) => !isVp(p)) }
}

// ---- groups: 'sponsorship:all', 'events:vp', 'operations:dirs', 'operations:team:marketing' ----
export function groupMembers(group: string, people: Person[]): Person[] {
  const [unit, scope, team] = group.split(':')
  if (!UNIT[unit as UnitId]) return []
  const { leads, team: rest } = unitPeople(unit as UnitId, people)
  if (scope === 'all') return [...leads, ...rest]
  if (scope === 'vp') return leads
  if (scope === 'team') return rest.filter((p) => p.portfolio === team)
  return rest
}
export function groupLabel(group: string) {
  const [unit, scope, team] = group.split(':')
  const name = UNIT[unit as UnitId]?.name ?? unit
  if (scope === 'all') return `Everyone in ${name}`
  if (scope === 'vp') return `${name} VP`
  if (scope === 'team') return `All ${TEAM_NAME[team as Portfolio] ?? team} directors`
  return `All ${name} directors`
}
export function groupOptions(unit: Unit): string[] {
  if (unit.officer) return []
  return [`${unit.id}:all`, `${unit.id}:vp`, `${unit.id}:dirs`, ...(unit.teams.length > 1 ? unit.teams.map((t) => `${unit.id}:team:${t}`) : [])]
}

/** Everyone on a task, including current members of any assigned portfolio. */
export function taskPeople(t: Task, people: Person[]): string[] {
  const ids = new Set(t.assignee_ids)
  t.assignee_groups.forEach((g) => groupMembers(g, people).forEach((p) => ids.add(p.id)))
  return [...ids]
}
export function assigneeSummary(t: Task, people: Person[]) {
  const covered = new Set(t.assignee_groups.flatMap((g) => groupMembers(g, people).map((p) => p.id)))
  const names = t.assignee_ids.filter((id) => !covered.has(id)).map((id) => personName(id, people))
  return [...t.assignee_groups.map(groupLabel), ...names].join(', ') || 'Unassigned'
}
export const personName = (id: string | null | undefined, people: Person[]) =>
  people.find((p) => p.id === id)?.full_name ?? 'Former member'

export function taskInUnit(t: Task, unit: UnitId, people: Person[]) {
  if (t.assignee_groups.some((g) => g.startsWith(`${unit}:`))) return true
  return people.some((p) => t.assignee_ids.includes(p.id) && unitOf(p) === unit) || (unit === 'sponsorship' && !!t.sponsor_id)
}

export function canEditTask(t: Task, me: Person, people: Person[]) {
  if (t.assigned_by === me.id || taskPeople(t, people).includes(me.id)) return true
  if (t.is_private) return false
  if (isPresident(me)) return true
  if (t.sponsor_id && me.extra_access?.includes('sponsorship')) return true
  const u = unitOf(me)
  return isVp(me) && !!u && taskInUnit(t, u, people)
}

/** People this person may put on a task. */
export function assignable(me: Person, people: Person[], sponsorTask = false) {
  const active = people.filter((p) => p.status === 'active')
  if (isPresident(me)) return active
  const u = unitOf(me)
  return active.filter((p) => p.id === me.id || (isVp(me) && !!u && unitOf(p) === u)
    || (sponsorTask && canSeeSponsors(me) && unitOf(p) === 'sponsorship'))
}
export function assignableGroupUnits(me: Person): Unit[] {
  if (isPresident(me)) return UNITS.filter((u) => !u.officer)
  const u = unitOf(me)
  return isVp(me) && u ? [UNIT[u]] : []
}

// ---- dates are plain 'yyyy-MM-dd' strings, in Sydney time ----
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' })
export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
export const fmtDay = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-AU', { ...opts, timeZone: 'UTC' })
export const fmtTime = (t: string | null) => (t ? t.slice(0, 5) : '')
export const fmtStamp = (s: string) =>
  new Date(s).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Sydney' })

export const isOverdue = (t: Task) => t.status !== 'completed' && !!t.due_date && t.due_date < today()

export function sortTasks(list: Task[]) {
  return [...list].sort((a, b) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')
    || a.created_at.localeCompare(b.created_at))
}
export function groupByDue(list: Task[]): { label: string; tasks: Task[]; late?: boolean }[] {
  const t = today(), week = addDays(t, 7)
  const pick = (fn: (d: string | null) => boolean) => sortTasks(list.filter((x) => fn(x.due_date)))
  return [
    { label: 'Overdue', tasks: pick((d) => !!d && d < t), late: true },
    { label: 'Due today', tasks: pick((d) => d === t) },
    { label: 'Next 7 days', tasks: pick((d) => !!d && d > t && d <= week) },
    { label: 'Later', tasks: pick((d) => !!d && d > week) },
    { label: 'No due date', tasks: pick((d) => !d) },
  ].filter((g) => g.tasks.length)
}
