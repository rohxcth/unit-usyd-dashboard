'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Check, ChevronDown, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmButton, ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { AssignPicker } from './task-form'
import { cn, STATUS_CONFIG } from '@/lib/utils'
import { send } from '@/lib/api'
import {
  PRIORITIES, STATUSES, assigneeSummary, canEditTask, daysBetween, fmtDay, fmtStamp, groupByDue, isPresident, isVp, personName, sortTasks, taskPeople, today, type Person,
} from '@/lib/org'
import type { Task, TaskComment } from '@/types'

export function DueChip({ date }: { date: string }) {
  const d = daysBetween(date, today())
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', d < 0 ? 'bg-[#FFE0EB] text-[#C42B2A]' : d <= 3 ? 'bg-[#FFF5D9] text-[#9A6700]' : 'bg-[#F5F7FA] text-[#5B76A6]')}>
      {d < 0 ? `${-d}d overdue` : d === 0 ? 'due today' : d === 1 ? 'due tomorrow' : `due ${fmtDay(date)}`}
    </span>
  )
}

export function CheckButton({ on, disabled, label, onClick }: { on: boolean; disabled?: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className={cn('mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border-2 transition-colors disabled:opacity-40',
        on ? 'border-[#0B8468] bg-[#0B8468] text-white' : 'border-[#B8C9DA] bg-white text-transparent hover:border-[#0070A2] hover:text-[#0070A2]')}>
      <Check className="h-3.5 w-3.5" strokeWidth={3} />
    </button>
  )
}

/** `by="due"` groups open tasks under Overdue, Due today and so on. */
export function TaskList({ tasks, me, people, empty, by = 'due', hideSponsor, hideMeeting }: {
  tasks: Task[]; me: Person; people: Person[]; empty: string; by?: 'due' | 'none'; hideSponsor?: boolean; hideMeeting?: boolean
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  if (!tasks.length) return <p className="py-6 text-center text-sm text-[#5B76A6]">{empty}</p>
  const row = (t: Task) => (
    <TaskRow key={t.id} task={t} me={me} people={people} open={openId === t.id} hideSponsor={hideSponsor} hideMeeting={hideMeeting}
      onToggle={() => setOpenId(openId === t.id ? null : t.id)} />
  )
  const open = tasks.filter((t) => t.status !== 'completed')
  const done = tasks.filter((t) => t.status === 'completed').sort((a, b) => (b.done_on ?? b.updated_at).localeCompare(a.done_on ?? a.updated_at))
  return (
    <div className="space-y-4">
      {by === 'due' ? groupByDue(open).map((g) => (
        <section key={g.label}>
          <h4 className={cn('mb-1 text-xs font-semibold', g.late ? 'text-[#C42B2A]' : 'text-[#5B76A6]')}>{g.label} <span className="font-normal">{g.tasks.length}</span></h4>
          <ul className="divide-y divide-[#EEF3F8]">{g.tasks.map(row)}</ul>
        </section>
      )) : open.length > 0 && <ul className="divide-y divide-[#EEF3F8]">{sortTasks(open).map(row)}</ul>}
      {done.length > 0 && (
        <section>
          {open.length > 0 && <h4 className="mb-1 text-xs font-semibold text-[#5B76A6]">Done <span className="font-normal">{done.length}</span></h4>}
          <ul className="divide-y divide-[#EEF3F8]">{done.map(row)}</ul>
        </section>
      )}
    </div>
  )
}

function TaskRow({ task: t, me, people, open, onToggle, hideSponsor, hideMeeting }: {
  task: Task; me: Person; people: Person[]; open: boolean; onToggle: () => void; hideSponsor?: boolean; hideMeeting?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  const editable = canEditTask(t, me, people), done = t.status === 'completed'
  const cfg = STATUS_CONFIG[t.status]

  async function patch(changes: Record<string, unknown>) {
    setBusy(true)
    const { error } = await send('PATCH', '/api/tasks', { taskId: t.id, isEventTask: !!t.is_event_task, ...changes })
    setBusy(false); setError(error)
    router.refresh()
  }

  return (
    <li className={cn('py-2.5', busy && 'opacity-60')}>
      <div className="flex items-start gap-3">
        <CheckButton on={done} disabled={!editable || busy} label={done ? 'Reopen' : 'Mark done'} onClick={() => patch({ status: done ? 'not_started' : 'completed' })} />
        <div className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-start gap-2 text-left">
            <span className="min-w-0 flex-1">
              {t.assigned_by && t.assigned_by !== me.id && taskPeople(t, people).includes(me.id) && !done && (
                <span className="block text-xs text-[#5B76A6]">{personName(t.assigned_by, people)} assigned you</span>
              )}
              <span className={cn('text-sm font-medium text-[#343C6A]', done && 'text-[#718EBF] line-through')}>{t.title}</span>
              {t.is_private && <Lock className="ml-1.5 inline h-3 w-3 text-[#718EBF]" aria-label="Private" />}
            </span>
            <ChevronDown className={cn('mt-0.5 h-4 w-4 flex-shrink-0 text-[#718EBF] transition-transform', open && 'rotate-180')} />
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#5B76A6]">
            {t.priority !== 'med' && <span className={cn('rounded-full px-2 py-0.5 font-semibold', t.priority === 'high' ? 'bg-[#FFE0EB] text-[#C42B2A]' : 'bg-[#F5F7FA]')}>{t.priority === 'high' ? 'High' : 'Low'}</span>}
            {!done && <span className={cn('rounded-full px-2 py-0.5 font-medium', cfg.bg, cfg.text)}>{cfg.label}</span>}
            {done ? t.done_on && <span>done {fmtDay(t.done_on)}</span> : t.due_date && <DueChip date={t.due_date} />}
            <span>{assigneeSummary(t, people)}</span>
            {t.event && <Link href={`/events/${t.event.id}`} className="rounded-full bg-[#E8F4FB] px-2 py-0.5 font-medium text-[#0070A2] hover:underline">Event: {t.event.name}</Link>}
            {!hideMeeting && t.meeting && <Link href={`/meetings/${t.meeting.id}`} className="rounded-full bg-[#E8F4FB] px-2 py-0.5 font-medium text-[#0070A2] hover:underline">{t.meeting.title}, {fmtDay(t.meeting.meeting_date)}</Link>}
            {!hideSponsor && t.sponsor && <Link href={`/sponsors/${t.sponsor.id}`} className="rounded-full bg-[#FFF5D9] px-2 py-0.5 font-medium text-[#9A6700] hover:underline">{t.sponsor.name}</Link>}
            {!open && t.last_update && <span className="w-full truncate italic">{personName(t.last_update_by, people)}: {t.last_update}</span>}
          </div>
          {open && (t.is_event_task
            ? <p className="mt-2 rounded-xl bg-[#F5F7FA] p-3 text-sm text-[#5B76A6]">{t.notes || 'No details.'} Edit this one from its event page.</p>
            : <TaskDetail task={t} me={me} people={people} editable={editable} patch={patch} />)}
          {error && <div className="mt-2"><ErrorNote>{error}</ErrorNote></div>}
        </div>
      </div>
    </li>
  )
}

function TaskDetail({ task: t, me, people, editable, patch }: {
  task: Task; me: Person; people: Person[]; editable: boolean; patch: (c: Record<string, unknown>) => Promise<void>
}) {
  const router = useRouter()
  const [comments, setComments] = useState<TaskComment[] | null>(null)
  const [draft, setDraft] = useState(''), [error, setError] = useState<string | null>(null)
  const [reassign, setReassign] = useState<{ ids: string[]; groups: string[] } | null>(null)
  const canReassign = editable && (isPresident(me) || isVp(me) || t.assigned_by === me.id)

  // Reloads whenever someone posts, because last_update changes with each comment.
  const [posted, setPosted] = useState(0)
  useEffect(() => {
    let live = true
    fetch(`/api/tasks/comments?taskId=${t.id}`)
      .then(async (res) => { if (!res.ok) throw new Error(); return res.json() })
      .then((json) => { if (live) setComments(json.data) })
      .catch(() => { if (live) { setComments([]); setError("Couldn't load updates.") } })
    return () => { live = false }
  }, [t.id, t.last_update, posted])

  async function post() {
    if (!draft.trim()) return
    const { error } = await send('POST', '/api/tasks/comments', { taskId: t.id, body: draft })
    setError(error)
    if (!error) { setDraft(''); setPosted(posted + 1); router.refresh() }
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-[#F5F7FA] p-3">
      {!editable && <p className="text-xs text-[#5B76A6]">You can view this task. Only the people on it, their VP and the President can change it.</p>}
      {editable && (
        <label className="block"><span className={fieldLabel}>Title</span>
          <Input defaultValue={t.title} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) patch({ title: v }) }} />
        </label>
      )}
      <label className="block"><span className={fieldLabel}>Notes</span>
        <Textarea rows={3} disabled={!editable} defaultValue={t.notes ?? ''} placeholder={editable ? 'Add context, links, what done looks like' : 'No notes'}
          onBlur={(e) => { if (e.target.value !== (t.notes ?? '')) patch({ notes: e.target.value }) }} />
      </label>
      <div className="flex flex-wrap gap-3">
        <label><span className={fieldLabel}>Status</span>
          <NativeSelect disabled={!editable} value={t.status} onChange={(e) => patch({ status: e.target.value })}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>
        <label><span className={fieldLabel}>Priority</span>
          <NativeSelect disabled={!editable} value={t.priority} onChange={(e) => patch({ priority: e.target.value })}>{PRIORITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>
        <label><span className={fieldLabel}>Due</span>
          <Input type="date" className="w-40" disabled={!editable} defaultValue={t.due_date ?? ''} onBlur={(e) => { if (e.target.value !== (t.due_date ?? '')) patch({ due_date: e.target.value }) }} /></label>
      </div>
      <p className="text-xs text-[#5B76A6]">
        On this task: <b className="text-[#343C6A]">{taskPeople(t, people).map((id) => personName(id, people)).join(', ') || 'nobody yet'}</b>
        {t.assigned_by && <> · Assigned by {personName(t.assigned_by, people)} on {fmtDay(t.created_at)}</>}
        {canReassign && !reassign && <button type="button" className="ml-2 font-semibold text-[#0070A2] hover:underline" onClick={() => setReassign({ ids: t.assignee_ids, groups: t.assignee_groups })}>Change people</button>}
      </p>
      {reassign && (
        <div className="space-y-2">
          <AssignPicker me={me} people={people} ids={reassign.ids} groups={reassign.groups} sponsorTask={!!t.sponsor_id} onChange={(ids, groups) => setReassign({ ids, groups })} />
          <div className="flex gap-2">
            <Button size="sm" type="button" onClick={async () => { await patch({ assignee_ids: reassign.ids, assignee_groups: reassign.groups }); setReassign(null) }}>Save people</Button>
            <Button size="sm" type="button" variant="ghost" onClick={() => setReassign(null)}>Cancel</Button>
          </div>
        </div>
      )}
      <div>
        <span className={fieldLabel}>Updates</span>
        {comments === null ? <p className="text-xs text-[#5B76A6]">Loading…</p> : !comments.length ? <p className="text-xs text-[#5B76A6]">No updates yet.</p> : (
          <ul className="space-y-2">{comments.map((c) => (
            <li key={c.id} className="rounded-lg bg-white p-2.5 text-sm text-[#343C6A]">
              <span className="block text-xs text-[#5B76A6]"><b>{personName(c.author_id, people)}</b> · {fmtStamp(c.created_at)}</span>
              <span className="whitespace-pre-wrap break-words">{c.body}</span>
            </li>))}
          </ul>
        )}
        {editable && (
          <div className="mt-2 flex items-end gap-2">
            <Textarea rows={2} className="flex-1" value={draft} aria-label="Post an update" placeholder="Post an update (Ctrl+Enter to send)" onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); post() } }} />
            <Button type="button" size="sm" disabled={!draft.trim()} onClick={post}>Post</Button>
          </div>
        )}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {editable && <div className="text-right"><ConfirmButton label="Delete task" onConfirm={async () => {
        const { error } = await send('DELETE', '/api/tasks', { taskId: t.id })
        setError(error); router.refresh()
      }} /></div>}
    </div>
  )
}
