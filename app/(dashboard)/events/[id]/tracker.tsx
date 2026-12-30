'use client'
import { useState } from 'react'
import { CheckCircle2, ChevronDown, ChevronRight, Circle, Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmButton, NativeSelect, fieldLabel } from '@/components/ui/native'
import { PROGRESS, SWITCHES, TEAM_FILL, semesterStart } from '@/lib/events'
import { STATUSES, daysBetween, fmtDay, personName, today, type Person } from '@/lib/org'
import { STATUS_CONFIG, cn } from '@/lib/utils'
import { BUCKET_LABELS, BUCKET_OFFSETS, PORTFOLIO_LABELS, type Event, type EventTask, type Portfolio, type TaskStatus, type TemplateBucket } from '@/types'
import { Check } from '../events-client'

type Save = (method: 'POST' | 'PATCH' | 'DELETE', url: string, body: Record<string, unknown>) => Promise<boolean>
const BUCKETS = Object.keys(BUCKET_LABELS) as TemplateBucket[]
const COLS = 'grid gap-x-4 gap-y-2 md:grid-cols-[minmax(0,1fr)_6rem_10rem_11rem_1.5rem]'
const TEAMS: Portfolio[] = ['events', 'marketing', 'sponsorship', 'publications']

/** Tasks added by hand sit with the nearest stage. */
function stageOf(t: EventTask, event: Event): TemplateBucket | 'other' {
  if (t.bucket) return t.bucket
  if (!t.deadline) return 'other'
  const d = daysBetween(t.deadline, event.event_date), gap = (b: TemplateBucket) => Math.abs(BUCKET_OFFSETS[b] - d)
  return BUCKETS.filter((b) => b !== 'semester_week2').reduce((a, b) => (gap(b) < gap(a) ? b : a))
}

export function Tracker({ event, tasks: saved, people, me, canManage, save, saveEvent }: {
  event: Event; tasks: EventTask[]; people: Person[]; me: Person; canManage: boolean; save: Save; saveEvent: (body: Partial<Event>) => Promise<boolean>
}) {
  // Ticks show straight away, before the page data comes back.
  const [pending, setPending] = useState<Record<string, Partial<EventTask>>>({})
  const [team, setTeam] = useState(''), [hideDone, setHideDone] = useState(false), [flipped, setFlipped] = useState<string[]>([])
  const [editing, setEditing] = useState<EventTask | 'new' | null>(null), [busy, setBusy] = useState(false)
  const t = today(), members = people.filter((p) => p.status === 'active')
  const tasks = saved.map((x) => ({ ...x, ...pending[x.id] }))
  const shown = tasks.filter((x) => (!team || (team === 'mine' ? x.assigned_to === me.id : x.portfolio === team)) && (!hideDone || x.status !== 'completed'))

  async function patch(task: EventTask, body: Partial<EventTask>) {
    setPending((p) => ({ ...p, [task.id]: { ...p[task.id], ...body } }))
    const ok = await save('PATCH', '/api/events', { taskId: task.id, ...body })
    if (!ok) setPending((p) => ({ ...p, [task.id]: {} }))
    else if (body.assigned_to && body.assigned_to !== me.id) await notify(task.id)
  }
  async function setEvent(body: Partial<Event>) { setBusy(true); await saveEvent(body); setBusy(false) }

  const switches = (
    <Card className="p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{SWITCHES.map((s) => (
        <div key={s.key} className={cn('rounded-xl p-3', event[s.key] ? 'bg-good-soft' : 'bg-page')}><Check label={s.label} hint={s.hint} on={event[s.key]} disabled={!canManage || busy} set={(v) => setEvent({ [s.key]: v })} /></div>))}</div>
      <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-4">
        {event.screened && <label><span className={fieldLabel}>Rego closes</span><Input key={event.rego_close} type="date" className="w-44" defaultValue={event.rego_close ?? ''} disabled={!canManage || busy} onBlur={(e) => e.target.value && e.target.value !== event.rego_close && setEvent({ rego_close: e.target.value })} /></label>}
        <label><span className={fieldLabel}>Semester week 1 starts</span><Input key={event.semester_start} type="date" className="w-44" defaultValue={event.semester_start ?? ''} disabled={!canManage || busy} onBlur={(e) => e.target.value && e.target.value !== event.semester_start && setEvent({ semester_start: e.target.value })} /></label>
        <p className="max-w-md self-end text-xs text-muted">Turning a switch off hides its tasks and keeps their progress. To move the event, change its date in Overview and every deadline moves with it.</p>
      </div>
    </Card>
  )
  const groups = [...BUCKETS, 'other' as const].map((b) => [b, shown.filter((x) => stageOf(x, event) === b)] as const).filter(([, l]) => l.length)

  return (
    <div className="space-y-4">
      {event.tracker ? switches : (
        <Card className="flex flex-wrap items-center gap-3 p-5 text-sm text-muted"><p className="flex-1">This event doesn&apos;t have the full tracker. You can still add single tasks.</p>
          {canManage && <Button size="sm" disabled={busy} onClick={() => setEvent({ tracker: true, ...(event.semester_start || !semesterStart(event.event_date) ? {} : { semester_start: semesterStart(event.event_date) }) })}>Add the tracker</Button>}</Card>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <NativeSelect aria-label="Show tasks for" value={team} onChange={(e) => setTeam(e.target.value)}><option value="">All teams</option><option value="mine">Assigned to me</option>{TEAMS.map((p) => <option key={p} value={p}>{PORTFOLIO_LABELS[p]}</option>)}</NativeSelect>
        <Check label="Hide done" on={hideDone} set={setHideDone} />
        {canManage && <Button size="sm" className="ml-auto gap-1.5" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add task</Button>}
        {canManage && event.tracker && <ConfirmButton label="Remove tracker" onConfirm={() => setEvent({ tracker: false })} />}
      </div>
      {!groups.length && <p className="py-8 text-center text-sm text-muted">{tasks.length ? 'No tasks match' : 'No tasks yet'}</p>}
      {groups.map(([b, list]) => {
        const done = list.filter((x) => x.status === 'completed').length
        const open = (done < list.length) !== flipped.includes(b)
        return (
          <Card key={b} className="overflow-hidden">
            <button type="button" aria-expanded={open} onClick={() => setFlipped((f) => (f.includes(b) ? f.filter((x) => x !== b) : [...f, b]))} className={cn('flex w-full items-center gap-2 px-4 py-2.5 text-left text-white', done === list.length ? 'bg-good-fill' : 'bg-navy')}>
              {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              <span className="text-sm font-semibold">{b === 'other' ? 'No deadline' : BUCKET_LABELS[b]}</span><span className="ml-auto text-xs font-semibold">{done}/{list.length} done</span>
            </button>
            {open && <div aria-hidden className="hidden bg-tint text-xs font-semibold text-navy md:flex"><span className="w-28 flex-none px-3 py-1.5">Team</span>
              <span className={`${COLS} flex-1 px-4 py-1.5`}><span>Task</span><span>Deadline</span><span>Assigned to</span><span>Progress</span><span /></span></div>}
            {open && <ul className="divide-y divide-line">{list.map((x) => {
              const isDone = x.status === 'completed', canEdit = canManage || x.assigned_to === me.id, late = !isDone && !!x.deadline && x.deadline < t
              return (
                <li key={x.id} className="flex text-sm">
                  <span className={cn('w-2 flex-none md:w-28 md:px-3 md:py-3 md:text-xs md:font-semibold', TEAM_FILL[x.portfolio])}><span className="sr-only md:not-sr-only">{PORTFOLIO_LABELS[x.portfolio]}</span></span>
                  <div className={`${COLS} min-w-0 flex-1 px-4 py-3 md:items-start`}>
                  <div className="flex min-w-0 gap-3">
                    <button type="button" disabled={!canEdit} aria-label={`Mark ${x.action_item} as ${isDone ? 'to do' : 'done'}`} onClick={() => patch(x, { status: isDone ? 'not_started' : 'completed' })} className="mt-0.5 self-start text-muted enabled:hover:text-link">
                      {isDone ? <CheckCircle2 className="h-4 w-4 text-good" /> : <Circle className="h-4 w-4" />}</button>
                    <div className="min-w-0"><p className={cn('font-medium text-ink', isDone && 'text-muted line-through')}>{x.action_item}</p>{x.action_details && !isDone && <Details text={x.action_details} />}</div>
                  </div>
                  <span aria-hidden className={cn('w-fit rounded-full px-2 py-0.5 text-xs font-semibold md:hidden', TEAM_FILL[x.portfolio])}>{PORTFOLIO_LABELS[x.portfolio]}</span>
                  <span className={`text-xs ${late ? 'font-semibold text-bad' : 'text-muted'}`}>{x.deadline ? fmtDay(x.deadline, { weekday: 'short', day: 'numeric', month: 'short' }) : x.due_rule ? 'ASAP' : 'No date'}{late && <span className="block font-normal">Overdue</span>}</span>
                  {canManage ? <NativeSelect aria-label={`Who does ${x.action_item}`} className="h-7 w-full text-xs" value={x.assigned_to ?? ''} onChange={(e) => patch(x, { assigned_to: e.target.value || null })}>
                    <option value="">Unassigned</option>{members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}{x.assigned_to && !members.some((m) => m.id === x.assigned_to) && <option value={x.assigned_to}>{personName(x.assigned_to, people)}</option>}</NativeSelect>
                    : <span className="text-xs text-muted">{x.assigned_to ? personName(x.assigned_to, people) : 'Unassigned'}</span>}
                  {canEdit ? <NativeSelect aria-label={`Status of ${x.action_item}`} className={cn('h-7 w-full text-xs font-semibold', PROGRESS[x.status])} value={x.status} onChange={(e) => patch(x, { status: e.target.value as TaskStatus })}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect>
                    : <span className={cn('w-fit rounded-full px-2 py-0.5 text-xs font-semibold', PROGRESS[x.status])}>{STATUS_CONFIG[x.status].label}</span>}
                  {canManage && <button type="button" aria-label={`Edit ${x.action_item}`} onClick={() => setEditing(x)} className="justify-self-start p-1 text-muted hover:text-link"><Pencil className="h-3.5 w-3.5" /></button>}
                  </div>
                </li>)
            })}</ul>}
          </Card>)
      })}
      {editing && <TaskForm key={editing === 'new' ? 'new' : editing.id} task={editing === 'new' ? null : editing} eventId={event.id} members={members} save={save} onClose={() => setEditing(null)} />}
    </div>
  )
}

const notify = (eventTaskId: string) => fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'event_task_assigned', eventTaskId }) }).catch(() => null)

const Details = ({ text }: { text: string }) => (
  <p className="mt-0.5 whitespace-pre-line break-words text-xs text-muted">{text.split(/(https?:\/\/\S+)/).map((s, i) => (i % 2 ? <a key={i} href={s} target="_blank" rel="noreferrer" className="text-link underline">{s}</a> : s))}</p>
)

function TaskForm({ task, eventId, members, save, onClose }: { task: EventTask | null; eventId: string; members: Person[]; save: Save; onClose: () => void }) {
  const [f, setF] = useState({ action_item: task?.action_item ?? '', action_details: task?.action_details ?? '', portfolio: task?.portfolio ?? 'events', deadline: task?.deadline ?? '' })
  const [who, setWho] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    const ok = task ? await save('PATCH', '/api/events', { taskId: task.id, ...f }) : await save('POST', '/api/events', { taskFor: eventId, ...f, assigned_to: who })
    setBusy(false); if (ok) onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="max-w-md">
      <DialogHeader><DialogTitle>{task ? 'Edit task' : 'Add task'}</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className={fieldLabel}>Task</span><Input required value={f.action_item} onChange={(e) => setF({ ...f, action_item: e.target.value })} /></label>
        <label className="block"><span className={fieldLabel}>Details</span><Textarea rows={4} value={f.action_details} onChange={(e) => setF({ ...f, action_details: e.target.value })} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className={fieldLabel}>Team</span><NativeSelect className="w-full" value={f.portfolio} onChange={(e) => setF({ ...f, portfolio: e.target.value as Portfolio })}>{Object.entries(PORTFOLIO_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>
          <label className="block"><span className={fieldLabel}>Deadline</span><Input type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></label>
        </div>
        {!task && <label className="block"><span className={fieldLabel}>Assigned to</span><NativeSelect className="w-full" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Unassigned</option>{members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</NativeSelect></label>}
        <DialogFooter>{task && <ConfirmButton className="mr-auto" label="Delete task" onConfirm={async () => { if (await save('DELETE', '/api/events', { taskId: task.id })) onClose() }} />}
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || !f.action_item.trim()}>Save</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  )
}
