'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lock, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import {
  PRIORITIES, UNITS, assignable, assignableGroupUnits, groupLabel, groupMembers, groupOptions, isPresident, unitOf, type Person,
} from '@/lib/org'

/** Pick people one by one, or a whole portfolio at once. */
export function AssignPicker({ me, people, ids, groups, onChange, sponsorTask }: {
  me: Person; people: Person[]; ids: string[]; groups: string[]; sponsorTask?: boolean
  onChange: (ids: string[], groups: string[]) => void
}) {
  const allowed = assignable(me, people, sponsorTask)
  const groupUnits = assignableGroupUnits(me)
  const covered = new Set(groups.flatMap((g) => groupMembers(g, people).map((p) => p.id)))
  const sections = [
    { key: 'president', name: 'President', unit: null, color: '#1A2B3C', list: allowed.filter(isPresident) },
    ...UNITS.map((u) => ({ key: u.id as string, name: u.name, unit: u, color: u.color, list: allowed.filter((p) => unitOf(p) === u.id) })),
    { key: 'other', name: 'Other', unit: null, color: '#718EBF', list: allowed.filter((p) => !isPresident(p) && !unitOf(p)) },
  ].filter((s) => s.list.length)

  return (
    <div className="divide-y divide-[#E2EBF4] rounded-xl border border-[#E2EBF4]">
      {sections.map((s) => {
        const options = s.unit && groupUnits.includes(s.unit) ? groupOptions(s.unit) : []
        const current = groups.find((g) => g.startsWith(`${s.key}:`)) ?? ''
        return (
          <div key={s.key} className="flex flex-wrap items-center gap-2 px-3 py-2">
            <span className="flex w-28 items-center gap-2 text-xs font-semibold text-[#343C6A]">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}
            </span>
            {options.length > 0 && (
              <NativeSelect className="h-7 text-xs" aria-label={`Assign the whole ${s.name} portfolio`} value={current}
                onChange={(e) => onChange(ids, [...groups.filter((g) => g !== current), ...(e.target.value ? [e.target.value] : [])])}>
                <option value="">Whole portfolio…</option>
                {options.map((g) => <option key={g} value={g}>{groupLabel(g)}</option>)}
              </NativeSelect>
            )}
            {s.list.map((p) => {
              const on = ids.includes(p.id) || covered.has(p.id)
              return (
                <button key={p.id} type="button" aria-pressed={on} disabled={covered.has(p.id)}
                  onClick={() => onChange(ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id], groups)}
                  className={cn('rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                    on ? 'border-[#0070A2] bg-[#0070A2] text-white' : 'border-[#D0DDE8] text-[#343C6A] hover:border-[#0070A2]')}>
                  {p.full_name}{p.id === me.id ? ' (you)' : ''}
                </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

export function TaskForm({ me, people, meetingId, sponsorId, label = 'New task', defaultNotes = '' }: {
  me: Person; people: Person[]; meetingId?: string; sponsorId?: string; label?: string; defaultNotes?: string
}) {
  const router = useRouter()
  const onlyMe = assignable(me, people, !!sponsorId).length <= 1
  const blank = { title: '', notes: '', priority: 'med', due_date: '', is_private: false, ids: onlyMe ? [me.id] : [] as string[], groups: [] as string[] }
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(blank)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return <Button type="button" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{label}</Button>

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) return setError('Give the task a title.')
    if (!form.ids.length && !form.groups.length) return setError('Pick at least one person or portfolio.')
    setSaving(true)
    const { error } = await send('POST', '/api/tasks', {
      title: form.title, notes: form.notes || defaultNotes, priority: form.priority, due_date: form.due_date, is_private: form.is_private,
      assignee_ids: form.ids, assignee_groups: form.groups,
      ...(meetingId ? { meeting_id: meetingId } : {}), ...(sponsorId ? { sponsor_id: sponsorId } : {}),
    })
    setSaving(false)
    setError(error)
    if (!error) { setForm(blank); setOpen(false); router.refresh() }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-[#D0DDE8] bg-[#F9FBFD] p-4">
      <Input autoFocus placeholder="Task title, e.g. Draft sponsor recap" aria-label="Task title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <Textarea rows={2} placeholder="Notes: context, links, what done looks like (optional)" aria-label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      <div>
        <span className={fieldLabel}>Assign to</span>
        <AssignPicker me={me} people={people} ids={form.ids} groups={form.groups} sponsorTask={!!sponsorId} onChange={(ids, groups) => setForm({ ...form, ids, groups })} />
        {onlyMe && <p className="mt-1.5 text-xs text-[#5B76A6]">You can add tasks for yourself. Your VP or the President can assign you others.</p>}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label><span className={fieldLabel}>Priority</span>
          <NativeSelect value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{PRIORITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect>
        </label>
        <label><span className={fieldLabel}>Due</span>
          <Input type="date" className="w-40" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
        </label>
        {!meetingId && !sponsorId && (
          <label className="flex h-9 items-center gap-2 text-sm text-[#343C6A]">
            <input type="checkbox" checked={form.is_private} onChange={(e) => setForm({ ...form, is_private: e.target.checked })} />
            <Lock className="h-3.5 w-3.5" />Private: only you and the people on it
          </label>
        )}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" onClick={() => { setOpen(false); setError(null) }}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Assign task'}</Button>
        </div>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </form>
  )
}

/** One-line form for adding a task to your own list. */
export function QuickAdd({ me }: { me: Person }) {
  const router = useRouter()
  const [title, setTitle] = useState(''), [due, setDue] = useState('')
  const [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const { error } = await send('POST', '/api/tasks', { title, due_date: due, assignee_ids: [me.id] })
    setSaving(false); setError(error)
    if (!error) { setTitle(''); setDue(''); router.refresh() }
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Input className="min-w-[180px] flex-1" placeholder="Add a task for yourself" aria-label="New task for yourself" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input type="date" className="w-40" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
        <Button type="submit" disabled={saving || !title.trim()}>Add</Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </form>
  )
}
