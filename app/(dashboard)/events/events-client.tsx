'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Calendar, MapPin, Plus, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { send } from '@/lib/api'
import { CATEGORIES, CATEGORY_KEYS, EVENT_TYPES, SWITCHES, type Category, semesterStart, teachingWeek } from '@/lib/events'
import { cn } from '@/lib/utils'
import { fmtDay, fmtTime, personName, today, type Person } from '@/lib/org'
import type { Event, EventTask } from '@/types'

export type EventRow = Pick<Event, 'id' | 'name' | 'event_date' | 'event_time' | 'end_time' | 'location' | 'tbc' | 'category' | 'event_type' | 'cohost' | 'lead_ids' | 'venue_status' | 'room_booking'>
  & { event_tasks: Pick<EventTask, 'status' | 'deadline' | 'action_item'>[] }

export function EventsClient({ events, people, canManage, past }: { events: EventRow[]; people: Person[]; canManage: boolean; past: boolean }) {
  const [search, setSearch] = useState(''), [cat, setCat] = useState<Category | null>(null), [creating, setCreating] = useState(false)
  const s = search.trim().toLowerCase()
  const matches = events.filter((e) => (!s || [e.name, e.location, e.cohost].some((x) => x?.toLowerCase().includes(s))))
  const shown = matches.filter((e) => !cat || e.category === cat)
  const months = [...new Set(shown.map((e) => e.event_date.slice(0, 7)))]
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input aria-label="Search events" placeholder="Search events" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!cat} onClick={() => setCat(null)} className={cn('rounded-full border-2 px-3 py-1 text-xs font-semibold', cat ? 'border-transparent bg-page text-muted' : 'border-navy bg-navy text-white')}>All {matches.length}</button>
          {CATEGORY_KEYS.map((k) => <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(cat === k ? null : k)}
            className={cn('rounded-full border-2 px-3 py-1 text-xs font-semibold', CATEGORIES[k].ring, cat === k ? CATEGORIES[k].fill : CATEGORIES[k].soft)}>{CATEGORIES[k].label} {matches.filter((e) => e.category === k).length}</button>)}
        </div>
        {canManage && !past && <Button onClick={() => setCreating(true)} className="ml-auto gap-2"><Plus className="h-4 w-4" /> New event</Button>}
      </div>

      {months.map((m) => (
        <section key={m} aria-label={fmtDay(`${m}-01`, { month: 'long', year: 'numeric' })}>
          <h2 className="mb-2 text-sm font-semibold text-ink">{fmtDay(`${m}-01`, { month: 'long', year: 'numeric' })}</h2>
          <div className="grid gap-3 lg:grid-cols-2">{shown.filter((e) => e.event_date.startsWith(m)).map((e) => <EventCard key={e.id} event={e} people={people} past={past} />)}</div>
        </section>
      ))}
      {!shown.length && (
        <div className="py-16 text-center text-muted"><Calendar className="mx-auto mb-3 h-10 w-10 text-line-strong" />
          <p className="font-medium">{events.length ? 'No events match' : past ? 'No past events' : 'No upcoming events'}</p></div>
      )}
      <Link href={past ? '/events' : '/events?show=past'} className="inline-block text-xs text-muted hover:text-link hover:underline">{past ? 'Back to upcoming events' : 'Show past events'}</Link>
      {creating && <NewEvent onClose={() => setCreating(false)} />}
    </div>
  )
}

function EventCard({ event: e, people, past }: { event: EventRow; people: Person[]; past: boolean }) {
  const t = today(), total = e.event_tasks.length, open = e.event_tasks.filter((x) => x.status !== 'completed'), done = total - open.length
  const next = open.filter((x) => x.deadline).sort((a, b) => a.deadline!.localeCompare(b.deadline!))[0]
  const late = !past && !!next && next.deadline! < t
  const time = [fmtTime(e.event_time), fmtTime(e.end_time)].filter(Boolean).join(' to ')
  const week = teachingWeek(e.event_date), c = e.category && CATEGORIES[e.category]
  return (
    <Link href={`/events/${e.id}`} className="block">
      <Card className={cn('flex h-full gap-4 border-l-8 p-4 transition-shadow hover:shadow-md', c ? c.edge : 'border-l-line-strong')}>
        <div className={cn('w-14 flex-none self-start rounded-xl py-2 text-center', c ? c.soft : 'bg-page text-muted')}>
          <div className="text-xs">{fmtDay(e.event_date, { weekday: 'short' })}</div>
          <div className="text-2xl font-bold leading-tight">{fmtDay(e.event_date, { day: 'numeric' })}</div>
          <div className="text-xs">{fmtDay(e.event_date, { month: 'short' })}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2"><h3 className="font-bold leading-snug text-ink">{e.name}</h3>{c && <span className={cn('flex-none rounded-full px-2 py-0.5 text-xs font-semibold', c.fill)}>{c.label}</span>}</div>
          <p className="mt-0.5 text-xs text-muted">{[e.event_type, week, time].filter(Boolean).join(' · ')}{e.tbc && <span className="ml-2 rounded-full border border-line-strong px-2 py-0.5 font-medium text-ink">Date TBC</span>}</p>
          {(e.location || e.lead_ids.length > 0) && (
            <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
              {e.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.location}</span>}
              {e.lead_ids.length > 0 && <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{e.lead_ids.map((id) => personName(id, people)).join(', ')}</span>}
            </p>
          )}
          {total > 0 && <>
            <div className="mt-2.5 flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-page"><span className="block h-full rounded-full bg-good-fill" style={{ width: `${(done / total) * 100}%` }} /></span>
              <span className="text-xs font-semibold text-ink">{done}/{total} done</span>
            </div>
            {!past && next && <p className={`mt-1 truncate text-xs ${late ? 'text-bad' : 'text-muted'}`}>{late ? 'Overdue' : 'Next'}: {next.action_item}, {fmtDay(next.deadline!)}</p>}
          </>}
        </div>
      </Card>
    </Link>
  )
}

function NewEvent({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState({ name: '', category: 'professional', event_type: EVENT_TYPES[0], event_date: '', event_time: '', end_time: '', location: '', tbc: false, tracker: true, screened: true, room_booking: true, catering: true, payment: false, has_sponsors: true })
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  async function save(ev: React.FormEvent) {
    ev.preventDefault(); setBusy(true)
    const { data, error } = await send('POST', '/api/events', { ...f, semester_start: semesterStart(f.event_date) })
    if (error || !data) { setError(error ?? 'Not saved'); setBusy(false); return }
    router.push(`/events/${data.id}`)
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>New event</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <label className="block"><span className={fieldLabel}>Event name</span><Input value={f.name} onChange={(e) => set({ name: e.target.value })} required /></label>
          <div className="grid grid-cols-2 gap-3">
            <label><span className={fieldLabel}>Group</span><NativeSelect className="w-full" value={f.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORY_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}</NativeSelect></label>
            <label><span className={fieldLabel}>Type</span><NativeSelect className="w-full" value={f.event_type} onChange={(e) => set({ event_type: e.target.value })}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</NativeSelect></label>
            <label className="col-span-2"><span className={fieldLabel}>Date</span><Input type="date" value={f.event_date} onChange={(e) => set({ event_date: e.target.value })} required /></label>
            <label><span className={fieldLabel}>Starts</span><Input type="time" value={f.event_time} onChange={(e) => set({ event_time: e.target.value })} /></label>
            <label><span className={fieldLabel}>Ends</span><Input type="time" value={f.end_time} onChange={(e) => set({ end_time: e.target.value })} /></label>
          </div>
          <label className="block"><span className={fieldLabel}>Venue</span><Input value={f.location} onChange={(e) => set({ location: e.target.value })} /></label>
          <Check on={f.tbc} set={(tbc) => set({ tbc })} label="Date still to be confirmed" />
          <fieldset className="space-y-2 rounded-xl bg-page p-3">
            <Check on={f.tracker} set={(tracker) => set({ tracker })} label="Add the event tracker" hint="The full checklist, with deadlines worked out from the date" />
            {f.tracker && <div className="grid gap-2 border-t border-line pt-2 sm:grid-cols-2">{SWITCHES.map((s) => <Check key={s.key} on={f[s.key]} set={(v) => set({ [s.key]: v })} label={s.label} />)}</div>}
          </fieldset>
          <ErrorNote>{error}</ErrorNote>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || !f.name.trim() || !f.event_date}>{busy ? 'Creating…' : 'Create event'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function Check({ on, set, label, hint, disabled }: { on: boolean; set: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input type="checkbox" className="mt-0.5 h-4 w-4 flex-none accent-brand" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} />
      <span>{label}{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
    </label>
  )
}
