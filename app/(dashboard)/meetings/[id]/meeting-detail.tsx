'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmButton, ErrorNote, fieldLabel } from '@/components/ui/native'
import { TaskForm } from '@/components/tasks/task-form'
import { TaskList } from '@/components/tasks/task-list'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { MEETING_GROUPS, fmtDay, fmtTime, meetingMembers, type Person } from '@/lib/org'
import type { Meeting, Task } from '@/types'

export function MeetingDetail({ meeting: m, me, people, canEdit, tasks, carried }: {
  meeting: Meeting; me: Person; people: Person[]; canEdit: boolean; tasks: Task[]; carried: Task[]
}) {
  const router = useRouter()
  const [form, setForm] = useState({
    title: m.title, meeting_date: m.meeting_date, meeting_time: fmtTime(m.meeting_time), location: m.location ?? '',
    agenda: m.agenda ?? '', notes: m.notes ?? '', attendee_ids: m.attendee_ids,
  })
  const [state, setState] = useState(''), [error, setError] = useState<string | null>(null)
  const pending = useRef<Record<string, unknown>>({})
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function flush() {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const changes = pending.current
    if (!Object.keys(changes).length) return
    pending.current = {}
    setState('Saving…')
    const { error } = await send('PATCH', '/api/meetings', { meetingId: m.id, ...changes })
    if (error) pending.current = { ...changes, ...pending.current }
    setError(error); setState(error ? 'Not saved' : 'Saved')
  }
  // Saves shortly after you stop typing, and straight away when you leave a field.
  function change(changes: Partial<typeof form>) {
    setForm((f) => ({ ...f, ...changes }))
    if (('title' in changes && !changes.title?.trim()) || ('meeting_date' in changes && !changes.meeting_date)) return
    pending.current = { ...pending.current, ...changes }
    setState('Editing…')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flush, 1000)
  }
  const flushRef = useRef(flush)
  useEffect(() => { flushRef.current = flush })
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (Object.keys(pending.current).length) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => { window.removeEventListener('beforeunload', warn); flushRef.current() }
  }, [])

  const candidates = [...meetingMembers(m.group_key, people), ...people.filter((p) => form.attendee_ids.includes(p.id))]
    .filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i)

  return (
    <div className="space-y-5" onBlur={() => flush()}>
      <div className="flex items-center justify-between">
        <Link href="/meetings" className="inline-flex items-center gap-2 text-sm text-[#5B76A6] hover:text-[#343C6A]"><ArrowLeft className="h-4 w-4" />My meetings</Link>
        <span role="status" className="text-xs text-[#5B76A6]">{state}</span>
      </div>
      <Card className="space-y-4 p-5">
        <p className="flex items-center gap-2 text-xs font-semibold text-[#5B76A6]"><span className="h-2 w-2 rounded-full" style={{ background: MEETING_GROUPS[m.group_key].color }} />{MEETING_GROUPS[m.group_key].name} meeting</p>
        <div className="flex flex-wrap items-end gap-3">
          <Input aria-label="Meeting title" className="h-11 min-w-[220px] flex-1 text-lg font-semibold" disabled={!canEdit} value={form.title} onChange={(e) => change({ title: e.target.value })} />
          <Input aria-label="Date" type="date" className="h-11 w-40" disabled={!canEdit} value={form.meeting_date} onChange={(e) => change({ meeting_date: e.target.value })} />
          <Input aria-label="Time" type="time" className="h-11 w-32" disabled={!canEdit} value={form.meeting_time} onChange={(e) => change({ meeting_time: e.target.value })} />
          <Input aria-label="Location" placeholder="Location" className="h-11 w-48" disabled={!canEdit} value={form.location} onChange={(e) => change({ location: e.target.value })} />
        </div>
        <div>
          <span className={fieldLabel}>Attendees ({form.attendee_ids.length})</span>
          <div className="flex flex-wrap gap-1.5">
            {candidates.map((p) => {
              const on = form.attendee_ids.includes(p.id)
              return <button key={p.id} type="button" aria-pressed={on} disabled={!canEdit}
                onClick={() => change({ attendee_ids: on ? form.attendee_ids.filter((x) => x !== p.id) : [...form.attendee_ids, p.id] })}
                className={cn('rounded-full border px-2.5 py-1 text-xs font-medium', on ? 'border-[#0070A2] bg-[#E8F4FB] text-[#0070A2]' : 'border-[#D0DDE8] text-[#718EBF]')}>{p.full_name}</button>
            })}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label><span className={fieldLabel}>Agenda</span><Textarea rows={10} disabled={!canEdit} value={form.agenda} onChange={(e) => change({ agenda: e.target.value })} /></label>
          <label><span className={fieldLabel}>Notes</span><Textarea rows={10} disabled={!canEdit} placeholder="What was discussed and decided" value={form.notes} onChange={(e) => change({ notes: e.target.value })} /></label>
        </div>
        <ErrorNote>{error}</ErrorNote>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-[#343C6A]">Actionables from this meeting</h2>
        <TaskList tasks={tasks} me={me} people={people} by="none" hideMeeting empty="None yet. Anything you assign here goes onto that person's task list." />
        <TaskForm me={me} people={people} meetingId={m.id} label="Assign actionable" defaultNotes={`From ${form.title} (${fmtDay(form.meeting_date)}).`} />
      </Card>
      {carried.length > 0 && (
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-[#343C6A]">Still open from earlier meetings ({carried.length})</h2>
          <TaskList tasks={carried} me={me} people={people} by="none" empty="" />
        </Card>
      )}
      {canEdit && <div className="text-right"><ConfirmButton label="Delete meeting" onConfirm={async () => {
        pending.current = {}
        const { error } = await send('DELETE', '/api/meetings', { meetingId: m.id })
        if (error) setError(error); else { router.push('/meetings'); router.refresh() }
      }} /></div>}
    </div>
  )
}
