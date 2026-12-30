'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { send } from '@/lib/api'
import { MEETING_GROUPS, fmtDay, fmtTime, isOverdue, meetingMembers, today, type Person } from '@/lib/org'
import type { Meeting, MeetingGroup, Task } from '@/types'

const AGENDA = '1. Actionables from last meeting\n2. Portfolio updates\n3. Upcoming events and deadlines\n4. Other business'

export function NewMeeting({ groups, people, meetings }: { groups: MeetingGroup[]; people: Person[]; meetings: Meeting[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ group: groups[0], title: '', date: today(), time: '', location: '' })
  if (!groups.length) return null
  if (!open) return <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New meeting</Button>
  const count = meetings.filter((m) => m.group_key === form.group).length
  const suggested = `${MEETING_GROUPS[form.group].name} meeting${count ? ` #${count + 1}` : ''}`

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const { data, error } = await send('POST', '/api/meetings', {
      group_key: form.group, title: form.title || suggested, meeting_date: form.date, meeting_time: form.time, location: form.location,
      agenda: AGENDA, attendee_ids: meetingMembers(form.group, people).map((p) => p.id),
    })
    setSaving(false); setError(error)
    if (data) router.push(`/meetings/${data.id}`)
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-[#D0DDE8] bg-[#F9FBFD] p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label><span className={fieldLabel}>Group</span>
          <NativeSelect value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value as MeetingGroup })}>
            {groups.map((g) => <option key={g} value={g}>{MEETING_GROUPS[g].name}</option>)}
          </NativeSelect></label>
        <label className="min-w-[200px] flex-1"><span className={fieldLabel}>Title</span>
          <Input placeholder={suggested} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        <label><span className={fieldLabel}>Date</span><Input type="date" required className="w-40" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        <label><span className={fieldLabel}>Time</span><Input type="time" className="w-32" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></label>
        <label><span className={fieldLabel}>Location</span><Input placeholder="Zoom, Fisher Library" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-xs text-[#5B76A6]">Everyone in the group is added and emailed. You can change attendees and the agenda next.</p>
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create meeting'}</Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </form>
  )
}

export function MeetingList({ meetings, tasks, empty }: { meetings: Meeting[]; tasks: Task[]; empty: string }) {
  if (!meetings.length) return <Card className="p-8 text-center text-sm text-[#5B76A6]">{empty}</Card>
  const t = today()
  const upcoming = meetings.filter((m) => m.meeting_date >= t).sort((a, b) => (a.meeting_date + (a.meeting_time ?? '')).localeCompare(b.meeting_date + (b.meeting_time ?? '')))
  const past = meetings.filter((m) => m.meeting_date < t).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date))
  return (
    <div className="space-y-5">
      {([['Upcoming', upcoming], ['Past', past]] as const).map(([label, list]) => list.length > 0 && (
        <section key={label}>
          <h2 className="mb-2 text-sm font-semibold text-[#343C6A]">{label}</h2>
          <Card className="divide-y divide-[#EEF3F8] overflow-hidden">
            {list.map((m) => {
              const actions = tasks.filter((x) => x.meeting_id === m.id), open = actions.filter((x) => x.status !== 'completed')
              const group = MEETING_GROUPS[m.group_key]
              return (
                <Link key={m.id} href={`/meetings/${m.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-[#F5F7FA]">
                  <span className="w-28 text-sm font-semibold text-[#0070A2]">{fmtDay(m.meeting_date, { weekday: 'short', day: 'numeric', month: 'short' })}
                    {m.meeting_time && <span className="block text-xs font-normal text-[#5B76A6]">{fmtTime(m.meeting_time)}</span>}</span>
                  <span className="min-w-[160px] flex-1">
                    <span className="block text-sm font-semibold text-[#343C6A]">{m.title}</span>
                    <span className="flex items-center gap-1.5 text-xs text-[#5B76A6]"><span className="h-2 w-2 rounded-full" style={{ background: group.color }} />{group.name}{m.location && ` · ${m.location}`}</span>
                  </span>
                  <span className="text-xs text-[#5B76A6]">{actions.length
                    ? <><b className={open.some(isOverdue) ? 'text-[#C42B2A]' : 'text-[#343C6A]'}>{open.length}</b> of {actions.length} actionables open</>
                    : `${m.attendee_ids.length} attending`}</span>
                </Link>
              )
            })}
          </Card>
        </section>
      ))}
    </div>
  )
}
