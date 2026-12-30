'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ConfirmButton, ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { addDays, fmtDay, fmtTime, today } from '@/lib/org'
import type { CalendarEvent } from '@/types'

type Kind = 'meeting' | 'task' | 'sponsor' | 'usyd' | 'key' | 'national'
export interface CalItem {
  id: string; kind: Kind; date: string; time: string | null; title: string; sub: string | null
  href?: string; late?: boolean; entry?: CalendarEvent; editable?: boolean
}
const KINDS: Record<Kind, { filter: string; label: string; color: string }> = {
  meeting: { filter: 'My meetings', label: 'Meeting', color: '#9B8FD4' },
  task: { filter: 'My tasks due', label: 'Task', color: '#343C6A' },
  sponsor: { filter: 'Sponsor follow-ups', label: 'Sponsor', color: '#E09600' },
  usyd: { filter: 'USYD events', label: 'USYD event', color: '#0070A2' },
  key: { filter: 'Key dates', label: 'Key date', color: '#0B8468' },
  national: { filter: 'Other chapters', label: 'Other chapter', color: '#C4588A' },
}
const DEFAULT_ON: Kind[] = ['meeting', 'task', 'sponsor', 'usyd', 'key']
const BLANK = { id: '', title: '', event_date: '', event_time: '', kind: 'key', description: '' }

export function CalendarClient({ items, showSponsors }: { items: CalItem[]; showSponsors: boolean }) {
  const router = useRouter()
  const [on, setOn] = useState<Kind[]>(DEFAULT_ON)
  const [selected, setSelected] = useState(today()), [month, setMonth] = useState(today().slice(0, 7))
  const [form, setForm] = useState<typeof BLANK | null>(null)
  const [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem('calendar-filters') ?? 'null'); if (Array.isArray(s)) setOn(s.filter((k) => k in KINDS)) } catch {}
  }, [])
  function toggle(k: Kind) {
    const next = on.includes(k) ? on.filter((x) => x !== k) : [...on, k]
    setOn(next)
    try { localStorage.setItem('calendar-filters', JSON.stringify(next)) } catch {}
  }
  function shift(n: number) {
    const [y, m] = month.split('-').map(Number)
    setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7))
  }

  const visible = useMemo(() => items.filter((i) => on.includes(i.kind))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99')), [items, on])
  const days = useMemo(() => {
    const first = `${month}-01`, lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7
    const [y, m] = month.split('-').map(Number), count = new Date(Date.UTC(y, m, 0)).getUTCDate()
    return Array.from({ length: Math.ceil((lead + count) / 7) * 7 }, (_, i) => addDays(first, i - lead))
  }, [month])
  const on_day = (d: string) => visible.filter((i) => i.date === d)
  const color = (i: CalItem) => i.late || (i.kind === 'task' && i.date < today()) ? '#C42B2A' : KINDS[i.kind].color

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    const { error } = await send(form.id ? 'PATCH' : 'POST', '/api/calendar-events', { ...form, tbc: false })
    setSaving(false); setError(error)
    if (!error) { setSelected(form.event_date); setMonth(form.event_date.slice(0, 7)); setForm(null); router.refresh() }
  }
  function open(i: CalItem) {
    if (i.href) return router.push(i.href)
    if (i.entry && i.editable) setForm({ id: i.id, title: i.title, event_date: i.date, event_time: fmtTime(i.time), kind: i.entry.kind, description: i.entry.description ?? '' })
  }
  const row = (i: CalItem) => (
    <button key={i.kind + i.id} type="button" onClick={() => open(i)} disabled={!i.href && !i.editable}
      className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left hover:bg-[#F5F7FA] disabled:cursor-default disabled:hover:bg-transparent">
      <span className="mt-1 h-8 w-1 flex-shrink-0 rounded-full" style={{ background: color(i) }} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-[#343C6A]">{i.title}</span>
        <span className="block text-xs text-[#5B76A6]">{[KINDS[i.kind].label, i.date !== selected && fmtDay(i.date), fmtTime(i.time)].filter(Boolean).join(' · ')}</span>
        {i.sub && <span className="block text-xs text-[#5B76A6]">{i.sub}</span>}
      </span>
    </button>
  )
  const dayItems = on_day(selected), coming = visible.filter((i) => i.date > selected).slice(0, 8)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(KINDS) as Kind[]).filter((k) => k !== 'sponsor' || showSponsors).map((k) => {
          const n = items.filter((i) => i.kind === k && i.date >= today()).length
          return (
            <button key={k} type="button" aria-pressed={on.includes(k)} onClick={() => toggle(k)}
              className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium', on.includes(k) ? 'border-[#B8C9DA] bg-white text-[#343C6A]' : 'border-transparent bg-[#EEF3F8] text-[#718EBF]')}>
              <span className="h-2 w-2 rounded-full" style={{ background: on.includes(k) ? KINDS[k].color : '#B8C9DA' }} />{KINDS[k].filter}{n > 0 && <span className="text-[#5B76A6]">{n}</span>}
            </button>
          )
        })}
        <Button className="ml-auto" onClick={() => { setError(null); setForm({ ...BLANK, event_date: selected }) }}><Plus className="h-4 w-4" />Add date</Button>
      </div>

      {form && (
        <form onSubmit={save} className="space-y-3 rounded-2xl border border-[#D0DDE8] bg-[#F9FBFD] p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[200px] flex-1"><span className={fieldLabel}>Title</span><Input autoFocus required placeholder="e.g. AGM or USU grant deadline" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label><span className={fieldLabel}>Date</span><Input type="date" required className="w-40" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} /></label>
            <label><span className={fieldLabel}>Time</span><Input type="time" className="w-32" value={form.event_time} onChange={(e) => setForm({ ...form, event_time: e.target.value })} /></label>
            <label><span className={fieldLabel}>Type</span><NativeSelect value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="key">Key date</option><option value="usyd">USYD event</option><option value="national">Other chapter event</option></NativeSelect></label>
          </div>
          <label className="block"><span className={fieldLabel}>Notes</span><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="flex items-center gap-2">
            {form.id && <ConfirmButton label="Delete" onConfirm={async () => {
              const { error } = await send('DELETE', '/api/calendar-events', { id: form.id })
              setError(error); if (!error) { setForm(null); router.refresh() }
            }} />}
            <Button type="button" variant="outline" className="ml-auto" onClick={() => setForm(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Add'}</Button>
          </div>
          <ErrorNote>{error}</ErrorNote>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center gap-1">
            <h2 className="mr-auto font-semibold text-[#343C6A]">{fmtDay(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
            <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => { setSelected(today()); setMonth(today().slice(0, 7)) }}>Today</Button>
            <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <div className="grid grid-cols-7">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-1 text-center text-xs font-semibold text-[#5B76A6]">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-[#E2EBF4]">
            {days.map((d) => {
              const list = on_day(d)
              return (
                <button key={d} type="button" onClick={() => setSelected(d)} aria-label={`${fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${list.length} items`}
                  className={cn('flex min-h-[48px] min-w-0 flex-col p-1 text-left sm:min-h-[88px] sm:p-1.5', d === selected ? 'bg-[#E8F4FB]' : 'bg-white hover:bg-[#F5F7FA]', !d.startsWith(month) && 'opacity-40')}>
                  <span className={cn('mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium', d === today() ? 'bg-[#0070A2] text-white' : 'text-[#5B76A6]')}>{Number(d.slice(8))}</span>
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {list.slice(0, 3).map((i) => <span key={i.kind + i.id} className="truncate rounded px-1 text-[11px] leading-4 text-white" style={{ background: color(i) }}>{i.title}</span>)}
                    {list.length > 3 && <span className="text-[11px] text-[#5B76A6]">+{list.length - 3} more</span>}
                  </span>
                  <span className="flex gap-0.5 sm:hidden">{list.slice(0, 4).map((i) => <span key={i.kind + i.id} className="h-1.5 w-1.5 rounded-full" style={{ background: color(i) }} />)}</span>
                </button>
              )
            })}
          </div>
        </Card>
        <Card className="self-start p-4">
          <h3 className="mb-2 font-semibold text-[#343C6A]">{fmtDay(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          {dayItems.length ? dayItems.map(row) : <p className="py-3 text-sm text-[#5B76A6]">Nothing on this day.</p>}
          {coming.length > 0 && <><h3 className="mb-2 mt-4 font-semibold text-[#343C6A]">Coming up</h3>{coming.map(row)}</>}
        </Card>
      </div>
    </div>
  )
}
