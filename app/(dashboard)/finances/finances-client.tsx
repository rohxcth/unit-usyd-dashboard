'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Paperclip, Plus, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorNote, NativeSelect } from '@/components/ui/native'
import { send } from '@/lib/api'
import { CATEGORIES, balanceOf, feeOf, money, sum, summarise, type Budget, type Category, type Entry, type SponsorMoney, type Start } from '@/lib/finance'
import { fmtDay } from '@/lib/org'
import { TONES } from '@/lib/sponsors'
import { cn } from '@/lib/utils'
import { EntryDialog, ImportDialog, SetupDialog } from './finance-dialogs'

const IN = '#0073A6', OUT = '#C97A00'
const PAID: Record<string, [string, string]> = { paid: ['Paid', TONES.good], unpaid: ['Not yet', TONES.bad], to_confirm: ['To confirm', TONES.wait] }

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return <Card className="p-5"><p className="text-sm font-semibold text-muted">{label}</p><p className="mt-1 text-2xl font-bold text-ink">{value}</p><p className="mt-1 text-xs text-muted">{note}</p></Card>
}

export function FinancesClient({ entries, budgets, start, sponsors, events, canEdit, year, thisYear }: {
  entries: Entry[]; budgets: Budget[]; start: Start | null; sponsors: SponsorMoney[]; events: { id: string; name: string }[]; canEdit: boolean; year: number; thisYear: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState<'import' | 'setup' | Entry | 'new' | null>(null), [error, setError] = useState<string | null>(null), [note, setNote] = useState('')
  const [search, setSearch] = useState(''), [cat, setCat] = useState<Category | ''>(''), [shown, setShown] = useState(50)
  const s = useMemo(() => summarise(entries, year), [entries, year])
  const years = [...new Set([thisYear + 1, thisYear, year, ...entries.map((e) => Number(e.happened_on.slice(0, 4)))])].sort((a, b) => b - a)
  const balance = balanceOf(start, entries), eventName = (id: string | null) => events.find((e) => e.id === id)?.name
  const plan = Object.fromEntries(budgets.filter((b) => b.year === year).map((b) => [b.category, b.amount])) as Partial<Record<Category, number>>
  const spend = [...s.spending, ...(Object.keys(plan) as Category[]).filter((c) => plan[c] && !s.spending.some((x) => x.category === c)).map((category) => ({ category, amount: 0 }))]
  const top = Math.max(1, ...spend.map((x) => Math.max(x.amount, plan[x.category] ?? 0)))
  const owed = sponsors.filter((x) => x.payment_status !== 'paid').map((x) => ({ ...x, fee: feeOf(x.package) }))
  const due = sum(owed.map((x) => (x.fee?.firm ? x.fee.amount : 0))), maybe = sum(owed.map((x) => (x.fee && !x.fee.firm ? x.fee.amount : 0)))
  const list = s.list.filter((e) => (!cat || e.category === cat) && `${e.description} ${e.note ?? ''} ${eventName(e.event_id) ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  const done = (message = '') => { setOpen(null); setError(null); setNote(message); router.refresh() }
  async function sort(e: Entry, category: string) {
    const { error } = await send('PATCH', '/api/finances', { id: e.id, category })
    setError(error); router.refresh()
  }
  const over = spend.filter((x) => plan[x.category] !== undefined && x.amount > plan[x.category]!)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="Year" value={year} onChange={(e) => router.push(`/finances?year=${e.target.value}`)}>{years.map((y) => <option key={y}>{y}</option>)}</NativeSelect>
        <p className="flex-1 text-sm text-muted">Only core exec can see this page.{!canEdit && ' The President and Treasurer can make changes.'}</p>
        {canEdit && <>
          <Button variant="secondary" onClick={() => setOpen('setup')}>Balance and budgets</Button>
          <Button variant="secondary" onClick={() => setOpen('new')}><Plus className="h-4 w-4" />Add entry</Button>
          <Button onClick={() => setOpen('import')}><Upload className="h-4 w-4" />Import bank file</Button>
        </>}
      </div>
      <ErrorNote>{error}</ErrorNote>
      <p role="status" className={note ? 'rounded-lg bg-good-soft px-3 py-2 text-sm text-good' : 'sr-only'}>{note}</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="In the bank" value={balance === null ? 'Not set' : money(balance)} note={balance === null ? 'Needs a starting balance' : entries.length ? `Up to ${fmtDay(entries[0].happened_on, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'No entries yet'} />
        <Tile label={`Money in, ${year}`} value={money(s.in)} note={s.income[0] ? `Mostly ${CATEGORIES[s.income[0].category].toLowerCase()}` : 'Nothing recorded'} />
        <Tile label={`Money out, ${year}`} value={money(s.out)} note={s.in || s.out ? `${s.in >= s.out ? 'Ahead' : 'Behind'} by ${money(Math.abs(s.in - s.out))}` : 'Nothing recorded'} />
        <Tile label="Sponsors still to pay" value={money(due)} note={maybe ? `Plus ${money(maybe)} proposed, not final` : 'From confirmed sponsors'} />
      </div>

      {(s.unsorted > 0 || over.length > 0) && (
        <Card className="space-y-1 p-5 text-sm text-ink">
          <h2 className="text-base font-bold">Worth a look</h2>
          {s.unsorted > 0 && <p>{s.unsorted} {s.unsorted === 1 ? 'entry is' : 'entries are'} not sorted into a category yet. <button type="button" className="font-semibold text-link underline" onClick={() => { setCat('uncategorised'); setSearch('') }}>Show them</button></p>}
          {over.map((x) => <p key={x.category}>{CATEGORIES[x.category]} is {money(x.amount - plan[x.category]!)} over its {year} budget.</p>)}
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center gap-4"><h2 className="flex-1 text-base font-bold text-ink">Money in and out by month</h2>
            {([['Money in', IN], ['Money out', OUT]] as const).map(([l, c]) => <span key={l} className="flex items-center gap-1.5 text-xs text-muted"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</div>
          {s.list.length ? (
            <div role="img" aria-label={`Money in and out for each month of ${year}. The entries below have the same figures.`}>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={s.months} barGap={2} barCategoryGap="28%" margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#D5E0E7" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#405A68' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#405A68' }} axisLine={false} tickLine={false} width={58} tickFormatter={(v) => money(Number(v))} />
                  <Tooltip formatter={(v) => money(Number(v), true)} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #C3D2DB' }} itemStyle={{ color: '#0F2A38' }} cursor={{ fill: '#E9F0F4' }} />
                  <Bar dataKey="in" name="Money in" fill={IN} radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="out" name="Money out" fill={OUT} radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="py-16 text-center text-sm text-muted">Nothing recorded for {year} yet.{canEdit && ' Import a bank file to fill this in.'}</p>}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-base font-bold text-ink">Where the money went</h2>
          {spend.length ? <ul className="space-y-3">{spend.map((x) => {
            const b = plan[x.category]
            return (
              <li key={x.category} title={`${CATEGORIES[x.category]}: ${money(x.amount, true)}`}>
                <div className="mb-1 flex justify-between gap-3 text-sm"><span className="text-ink">{CATEGORIES[x.category]}</span>
                  <span className="text-muted"><b className="text-ink">{money(x.amount)}</b>{b !== undefined && ` of ${money(b)}${x.amount > b ? ', over budget' : ''}`}</span></div>
                <div className="relative h-2.5 rounded-sm bg-page"><div className="h-full rounded-r" style={{ width: `${(x.amount / top) * 100}%`, background: OUT }} />
                  {b !== undefined && <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `min(calc(100% - 2px), ${(b / top) * 100}%)` }} />}</div>
              </li>
            )
          })}</ul> : <p className="py-16 text-center text-sm text-muted">No spending recorded for {year} yet.</p>}
          {spend.some((x) => plan[x.category] !== undefined) && <p className="mt-3 text-xs text-muted">The dark line marks the budget.</p>}
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold text-ink">Subscriptions</h2>
          <p className="mb-3 text-xs text-muted">Counted in the year they were paid back, which can be months after the charge.</p>
          {s.subscriptions.length ? <table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 font-semibold">Service</th><th className="py-2 text-right font-semibold">Payments</th><th className="py-2 text-right font-semibold">Total, {year}</th></tr></thead>
            <tbody>{s.subscriptions.map((x) => <tr key={x.name} className="border-b border-rule"><td className="py-2 text-ink">{x.name}</td><td className="py-2 text-right tabular-nums text-muted">{x.count}</td><td className="py-2 text-right tabular-nums text-ink">{money(x.amount, true)}</td></tr>)}
              <tr className="font-bold text-ink"><td className="py-2">All subscriptions</td><td className="py-2 text-right tabular-nums">{s.subscriptions.reduce((t, x) => t + x.count, 0)}</td><td className="py-2 text-right tabular-nums">{money(sum(s.subscriptions.map((x) => x.amount)), true)}</td></tr></tbody></table>
            : <p className="py-10 text-center text-sm text-muted">No subscriptions recorded for {year}.</p>}
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold text-ink">Sponsor payments</h2>
          <p className="mb-3 text-xs text-muted">Confirmed USYD sponsors. Payment status comes from the Sponsors page.</p>
          <table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 font-semibold">Sponsor</th><th className="py-2 text-right font-semibold">Fee</th><th className="py-2 pl-4 font-semibold">Paid</th></tr></thead>
            <tbody>{sponsors.map((x) => { const f = feeOf(x.package), [label, tone] = PAID[x.payment_status ?? ''] ?? ['To confirm', TONES.wait]; return (
              <tr key={x.id} className="border-b border-rule last:border-0"><td className="py-2 text-ink">{x.name}</td><td className="py-2 text-right tabular-nums text-ink">{f ? money(f.amount) : 'TBC'}{f && !f.firm && <span className="block text-xs text-muted">proposed</span>}</td>
                <td className="py-2 pl-4"><span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', tone)}>{label}</span></td></tr>) })}</tbody></table>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-base font-bold text-ink">Cost of each event</h2>
          {s.events.length ? <table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 font-semibold">Event</th><th className="py-2 text-right font-semibold">In</th><th className="py-2 text-right font-semibold">Out</th></tr></thead>
            <tbody>{s.events.map((e) => <tr key={e.id} className="border-b border-rule last:border-0"><td className="py-2"><Link href={`/events/${e.id}`} className="text-link hover:underline">{eventName(e.id) ?? 'Deleted event'}</Link></td><td className="py-2 text-right tabular-nums">{money(e.in)}</td><td className="py-2 text-right tabular-nums">{money(e.out)}</td></tr>)}</tbody></table>
            : <p className="py-10 text-center text-sm text-muted">Open an entry and choose its event to see what each one cost.</p>}
        </Card>
      </div>

      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="flex-1 text-base font-bold text-ink">Entries, {year} <span className="font-normal text-muted">({list.length})</span></h2>
          <Input aria-label="Search entries" placeholder="Search" className="w-44" value={search} onChange={(e) => setSearch(e.target.value)} />
          <NativeSelect aria-label="Filter by category" value={cat} onChange={(e) => setCat(e.target.value as Category | '')}><option value="">All categories</option>{Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted">{['Date', 'What for', 'Category', 'Amount'].map((h) => <th key={h} className={cn('py-2 pr-3 font-semibold', h === 'Amount' && 'pr-0 text-right')}>{h}</th>)}</tr></thead>
          <tbody>{list.slice(0, shown).map((e) => (
            <tr key={e.id} className="border-b border-rule last:border-0">
              <td className="whitespace-nowrap py-2 pr-3 text-muted">{fmtDay(e.happened_on)}</td>
              <td className="py-2 pr-3">{canEdit ? <button type="button" className="text-left text-link hover:underline" onClick={() => setOpen(e)}>{e.description}</button> : <span className="text-ink">{e.description}</span>}
                {e.receipt_url && <a href={e.receipt_url} target="_blank" rel="noreferrer" aria-label={`Receipt for ${e.description}`} className="ml-2 inline-block text-link"><Paperclip className="inline h-3.5 w-3.5" /></a>}
                {(e.event_id || e.note) && <span className="block text-xs text-muted">{[eventName(e.event_id), e.note].filter(Boolean).join(' · ')}</span>}</td>
              <td className="py-2 pr-3">{canEdit ? <NativeSelect aria-label={`Category for ${e.description}`} className="h-8" value={e.category} onChange={(x) => sort(e, x.target.value)}>{Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect> : CATEGORIES[e.category]}</td>
              <td className={cn('whitespace-nowrap py-2 text-right font-semibold tabular-nums', e.amount > 0 ? 'text-good' : 'text-ink')}>{e.amount > 0 ? '+' : ''}{money(e.amount, true)}</td>
            </tr>))}</tbody></table></div>
        {!list.length && <p className="py-8 text-center text-sm text-muted">{s.list.length ? 'Nothing matches.' : `No entries for ${year} yet.`}</p>}
        {list.length > shown && <Button variant="secondary" className="mt-3" onClick={() => setShown(shown + 100)}>Show more</Button>}
      </Card>

      {open === 'import' && <ImportDialog sponsors={sponsors.map((x) => x.name)} hasStart={!!start} onClose={() => setOpen(null)} onDone={(m, y) => { done(m); if (y !== year) router.push(`/finances?year=${y}`) }} />}
      {open === 'setup' && <SetupDialog start={start} plan={plan} year={year} onClose={() => { setOpen(null); router.refresh() }} />}
      {open !== null && open !== 'import' && open !== 'setup' && <EntryDialog entry={open === 'new' ? null : open} events={events} onClose={() => setOpen(null)} onDone={() => done()} />}
    </div>
  )
}
