'use client'
import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmButton, NativeSelect, fieldLabel } from '@/components/ui/native'
import { CATEGORIES, CATEGORY_KEYS, EVENT_TYPES, FIRM_STATUS, VENUE_STATUS, money, semesterStart, type BudgetLine, type EventFirm } from '@/lib/events'
import { fmtTime, personName, type Person } from '@/lib/org'
import type { Event } from '@/types'
import { Check } from '../events-client'
import type { Treasury } from './event-detail-client'

type Save = (method: 'POST' | 'PATCH' | 'DELETE', url: string, body: Record<string, unknown>) => Promise<boolean>
const LINES = '/api/events/lines'
const TONE = { to_invite: 'bg-page text-muted', invited: 'bg-warn-soft text-warn', confirmed: 'bg-good-soft text-good', declined: 'bg-bad-soft text-bad', none: 'bg-page text-muted', enquired: 'bg-warn-soft text-warn', booked: 'bg-good-soft text-good' }
const Pill = ({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) => <span className={`flex-none rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{children}</span>

export function Overview({ event, firms, budget, treasury, sponsors, people, canManage, save, saveEvent }: {
  event: Event; firms: EventFirm[]; budget: BudgetLine[]; treasury: Treasury; sponsors: { id: string; name: string }[]
  people: Person[]; canManage: boolean; save: Save; saveEvent: (body: Partial<Event>) => Promise<boolean>
}) {
  const [editing, setEditing] = useState(false)
  if (editing) return <DetailsForm event={event} people={people} saveEvent={saveEvent} onClose={() => setEditing(false)} />
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Section title="Event details" action={canManage && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>}>
        <dl className="space-y-3">
          <Row label="Group">{event.category && CATEGORIES[event.category].label}</Row>
          <Row label="Type">{event.event_type}</Row>
          <Row label="Format">{event.format}</Row>
          <Row label="About">{event.description}</Row>
          <Row label="Run with">{event.cohost}</Row>
          <Row label="Audience">{event.audience}</Row>
          <Row label="Expected numbers">{event.capacity}</Row>
          <Row label="Leads">{event.lead_ids.map((id) => personName(id, people)).join(', ')}</Row>
          <Row label="Notes">{event.notes}</Row>
        </dl>
      </Section>
      <Section title="Venue and catering" action={<Pill tone={event.venue_status}>{VENUE_STATUS[event.venue_status]}</Pill>}>
        <dl className="space-y-3">
          <Row label="Venue">{event.location}</Row>
          <Row label="Venue notes">{event.venue_notes}</Row>
          <Row label="Catering">{event.catering_notes}</Row>
        </dl>
      </Section>
      <Firms eventId={event.id} firms={firms} sponsors={sponsors} canManage={canManage} save={save} />
      {canManage && <Budget eventId={event.id} budget={budget} treasury={treasury} save={save} />}
    </div>
  )
}

const Section = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <Card className="p-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-ink">{title}</h2>{action}</div>{children}</Card>
)
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid gap-x-3 text-sm sm:grid-cols-[8rem_1fr]"><dt className="text-muted">{label}</dt><dd className="whitespace-pre-line break-words text-ink">{children || <span className="text-muted">Not set</span>}</dd></div>
)

function DetailsForm({ event, people, saveEvent, onClose }: { event: Event; people: Person[]; saveEvent: (body: Partial<Event>) => Promise<boolean>; onClose: () => void }) {
  const text = (v: string | null) => v ?? ''
  const [f, setF] = useState({
    name: event.name, category: text(event.category), event_type: text(event.event_type), event_date: event.event_date, tbc: event.tbc, event_time: fmtTime(event.event_time), end_time: fmtTime(event.end_time),
    format: text(event.format), description: text(event.description), cohost: text(event.cohost), audience: text(event.audience), capacity: event.capacity == null ? '' : String(event.capacity),
    lead_ids: event.lead_ids, notes: text(event.notes), location: text(event.location), venue_status: event.venue_status, venue_notes: text(event.venue_notes), catering_notes: text(event.catering_notes),
  })
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    const moved = f.event_date !== event.event_date
    const ok = await saveEvent({ ...f, capacity: f.capacity === '' ? null : Number(f.capacity), ...(moved && semesterStart(f.event_date) ? { semester_start: semesterStart(f.event_date) } : {}) } as Partial<Event>)
    setBusy(false)
    if (ok) onClose()
  }
  type TextKey = 'name' | 'event_date' | 'event_time' | 'end_time' | 'cohost' | 'audience' | 'capacity' | 'location'
  const field = (k: TextKey, label: string, type = 'text') => (
    <label className="block"><span className={fieldLabel}>{label}</span><Input type={type} min={type === 'number' ? 0 : undefined} required={k === 'name' || k === 'event_date'} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>)
  const area = (k: 'format' | 'description' | 'notes' | 'venue_notes' | 'catering_notes', label: string, hint?: string) => (
    <label className="block"><span className={fieldLabel}>{label}</span><Textarea rows={2} placeholder={hint} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>)
  const active = people.filter((p) => p.status === 'active' || f.lead_ids.includes(p.id))
  return (
    <Card className="p-5"><form onSubmit={submit} className="space-y-4">
      {field('name', 'Event name')}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block"><span className={fieldLabel}>Group</span><NativeSelect className="w-full" value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="">Not set</option>{CATEGORY_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}</NativeSelect></label>
        <label className="block"><span className={fieldLabel}>Type</span><NativeSelect className="w-full" value={f.event_type} onChange={(e) => set({ event_type: e.target.value })}><option value="">Not set</option>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</NativeSelect></label>
        {field('event_date', 'Date', 'date')}{field('event_time', 'Starts', 'time')}{field('end_time', 'Ends', 'time')}
      </div>
      <Check on={f.tbc} set={(tbc) => set({ tbc })} label="Date still to be confirmed" hint="Moving the date moves every tracker deadline with it" />
      <div className="grid gap-3 lg:grid-cols-2">{area('format', 'Format', 'e.g. 45 min panel, then networking')}{area('description', 'About')}</div>
      <div className="grid gap-3 sm:grid-cols-3">{field('cohost', 'Run with')}{field('audience', 'Audience')}{field('capacity', 'Expected numbers', 'number')}</div>
      <fieldset><legend className={fieldLabel}>Leads</legend><div className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-lg border border-line p-3">{active.map((p) => (
        <Check key={p.id} label={p.full_name ?? 'Unnamed'} on={f.lead_ids.includes(p.id)} set={(v) => set({ lead_ids: v ? [...f.lead_ids, p.id] : f.lead_ids.filter((x) => x !== p.id) })} />))}</div></fieldset>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">{field('location', 'Venue')}
        <label className="block"><span className={fieldLabel}>Venue status</span><NativeSelect className="w-full" value={f.venue_status} onChange={(e) => set({ venue_status: e.target.value as Event['venue_status'] })}>{Object.entries(VENUE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label></div>
      <div className="grid gap-3 lg:grid-cols-2">{area('venue_notes', 'Venue notes', 'Capacity, quote, booking contact')}{area('catering_notes', 'Catering', 'Supplier, menu, dietary needs')}</div>
      {area('notes', 'Notes')}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
    </form></Card>
  )
}

function Firms({ eventId, firms, sponsors, canManage, save }: { eventId: string; firms: EventFirm[]; sponsors: { id: string; name: string }[]; canManage: boolean; save: Save }) {
  const [open, setOpen] = useState<string | null>(null)
  const count = firms.filter((f) => f.status === 'confirmed').length
  return (
    <Section title="Sponsors and reps" action={firms.length > 0 && <span className="text-xs text-muted">{count} of {firms.length} confirmed</span>}>
      {!firms.length && open !== 'new' && <p className="text-sm text-muted">No firms added yet.</p>}
      <ul className="divide-y divide-rule">{firms.map((f) => (
        <li key={f.id} className="py-3 first:pt-0">
          {open === f.id ? <FirmForm firm={f} sponsors={sponsors} onClose={() => setOpen(null)} submit={(b) => save('PATCH', LINES, { line: 'firm', id: f.id, ...b })} remove={() => save('DELETE', LINES, { line: 'firm', id: f.id })} /> : (
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-ink">{f.firm}</p>
                <p className={`whitespace-pre-line ${f.reps ? 'text-ink' : 'text-muted'}`}>{f.reps || 'Reps not confirmed'}</p>
                {f.note && <p className="text-xs text-muted">{f.note}</p>}
              </div>
              <Pill tone={f.status}>{FIRM_STATUS[f.status]}</Pill>
              {canManage && <button type="button" aria-label={`Edit ${f.firm}`} onClick={() => setOpen(f.id)} className="p-0.5 text-muted hover:text-link"><Pencil className="h-3.5 w-3.5" /></button>}
            </div>)}
        </li>))}
      </ul>
      {canManage && (open === 'new'
        ? <FirmForm sponsors={sponsors} onClose={() => setOpen(null)} submit={(b) => save('POST', LINES, { line: 'firm', event_id: eventId, ...b })} />
        : <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={() => setOpen('new')}><Plus className="h-3.5 w-3.5" /> Add firm</Button>)}
    </Section>
  )
}

function FirmForm({ firm, sponsors, submit, remove, onClose }: { firm?: EventFirm; sponsors: { id: string; name: string }[]; submit: (b: Record<string, unknown>) => Promise<boolean>; remove?: () => Promise<boolean>; onClose: () => void }) {
  const [f, setF] = useState({ firm: firm?.firm ?? '', status: firm?.status ?? 'to_invite', reps: firm?.reps ?? '', note: firm?.note ?? '' })
  async function go(e: React.FormEvent) {
    e.preventDefault()
    const match = sponsors.find((s) => s.name.toLowerCase() === f.firm.trim().toLowerCase())?.id
    const sponsor_id = match ?? (firm && f.firm.trim() === firm.firm ? firm.sponsor_id : null)
    if (await submit({ ...f, firm: f.firm.trim(), sponsor_id })) onClose()
  }
  return (
    <form onSubmit={go} className="space-y-3 rounded-xl bg-page p-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <label className="block"><span className={fieldLabel}>Firm</span><Input list="event-firms" required value={f.firm} onChange={(e) => setF({ ...f, firm: e.target.value })} /></label>
        <datalist id="event-firms">{sponsors.map((s) => <option key={s.id} value={s.name} />)}</datalist>
        <label className="block"><span className={fieldLabel}>Status</span><NativeSelect className="w-full" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as EventFirm['status'] })}>{Object.entries(FIRM_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>
      </div>
      <label className="block"><span className={fieldLabel}>Reps, one per line</span><Textarea rows={3} placeholder="Name, role" value={f.reps} onChange={(e) => setF({ ...f, reps: e.target.value })} /></label>
      <label className="block"><span className={fieldLabel}>Note</span><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <div className="flex items-center gap-2"><Button type="submit" size="sm">Save</Button><Button type="button" size="sm" variant="outline" onClick={onClose}>Cancel</Button>{remove && <ConfirmButton className="ml-auto" label="Remove" onConfirm={remove} />}</div>
    </form>
  )
}

function Budget({ eventId, budget, treasury, save }: { eventId: string; budget: BudgetLine[]; treasury: Treasury; save: Save }) {
  const [open, setOpen] = useState<string | null>(null)
  const sum = (k: BudgetLine['kind']) => budget.filter((b) => b.kind === k).reduce((n, b) => n + b.amount, 0)
  const cost = sum('cost'), income = sum('income')
  return (
    <Section title="Budget" action={<span className="text-xs text-muted">Directors and core exec only</span>}>
      {treasury && (
        <dl className="mb-4 grid grid-cols-3 gap-3 rounded-xl bg-page p-3 text-sm">
          <div><dt className="text-xs text-muted">Treasury budget</dt><dd className="font-semibold text-ink">{treasury.plan == null ? 'Not set' : money(treasury.plan)}</dd></div>
          <div><dt className="text-xs text-muted">Spent so far</dt><dd className="font-semibold text-ink">{money(treasury.out)}</dd></div>
          <div><dt className="text-xs text-muted">Received</dt><dd className="font-semibold text-ink">{money(treasury.in)}</dd></div>
          <p className="col-span-3 text-xs text-muted">From the Finances tab. Only core exec see this part.</p>
        </dl>
      )}
      {!budget.length && open !== 'new' && <p className="text-sm text-muted">No budget lines yet. Add each cost, such as venue, catering and gifts.</p>}
      <ul className="divide-y divide-rule">{budget.map((b) => (
        <li key={b.id} className="py-2">
          {open === b.id ? <BudgetForm line={b} onClose={() => setOpen(null)} submit={(x) => save('PATCH', LINES, { line: 'budget', id: b.id, ...x })} remove={() => save('DELETE', LINES, { line: 'budget', id: b.id })} /> : (
            <div className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1 text-ink">{b.item}{b.note && <span className="block text-xs text-muted">{b.note}</span>}</span>
              <span className={b.kind === 'income' ? 'text-good' : 'text-ink'}>{b.kind === 'income' && '+'}{money(b.amount)}</span>
              <button type="button" aria-label={`Edit ${b.item}`} onClick={() => setOpen(b.id)} className="p-0.5 text-muted hover:text-link"><Pencil className="h-3.5 w-3.5" /></button>
            </div>)}
        </li>))}
      </ul>
      {budget.length > 0 && <p className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-semibold text-ink"><span>{income ? 'Cost after income' : 'Total cost'}</span><span>{money(cost - income)}</span></p>}
      {open === 'new'
        ? <BudgetForm onClose={() => setOpen(null)} submit={(x) => save('POST', LINES, { line: 'budget', event_id: eventId, ...x })} />
        : <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={() => setOpen('new')}><Plus className="h-3.5 w-3.5" /> Add line</Button>}
    </Section>
  )
}

function BudgetForm({ line, submit, remove, onClose }: { line?: BudgetLine; submit: (b: Record<string, unknown>) => Promise<boolean>; remove?: () => Promise<boolean>; onClose: () => void }) {
  const [f, setF] = useState({ item: line?.item ?? '', kind: line?.kind ?? 'cost', amount: line ? String(line.amount) : '', note: line?.note ?? '' })
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await submit({ ...f, item: f.item.trim(), amount: Number(f.amount) })) onClose() }} className="space-y-3 rounded-xl bg-page p-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_7rem]">
        <label className="block"><span className={fieldLabel}>Item</span><Input required value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} /></label>
        <label className="block"><span className={fieldLabel}>Amount ($)</span><Input required type="number" min="0" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
        <label className="block"><span className={fieldLabel}>Kind</span><NativeSelect className="w-full" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as BudgetLine['kind'] })}><option value="cost">Cost</option><option value="income">Income</option></NativeSelect></label>
      </div>
      <label className="block"><span className={fieldLabel}>Note</span><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <div className="flex items-center gap-2"><Button type="submit" size="sm">Save</Button><Button type="button" size="sm" variant="outline" onClick={onClose}>Cancel</Button>{remove && <ConfirmButton className="ml-auto" label="Remove" onConfirm={remove} />}</div>
    </form>
  )
}
