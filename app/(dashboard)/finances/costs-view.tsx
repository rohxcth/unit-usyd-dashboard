'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card } from '@/components/ui/card'
import { Segmented } from '@/components/ui/native'
import { CATEGORIES, fyName, money, sum, type Category, type Summary } from '@/lib/finance'
import { fmtDay } from '@/lib/org'
import { cn } from '@/lib/utils'
import { Tile } from './finances-client'

const FIXED = '#2F5D9B', VARIABLE = '#C97A00'
const th = 'py-2 pl-3 text-right font-semibold first:pl-0 first:text-left', td = 'py-2 pl-3 text-right tabular-nums first:pl-0 first:text-left'
const change = (n: number) => (n ? `${n > 0 ? '+' : '-'}${money(Math.abs(n))}` : 'Same')

export function CostsView({ now, before, year, events }: { now: Summary; before: Summary; year: number; events: { id: string; name: string; event_date: string }[] }) {
  const [by, setBy] = useState<'type' | 'category' | 'event' | 'month'>('type'), fy = fyName(year), last = fyName(year - 1)
  const n = now.events.filter((e) => e.total).length, spent = sum(now.events.map((e) => e.total))
  const of = (s: Summary, c: Category) => s.spending.find((x) => x.category === c)?.amount ?? 0
  const rows = (Object.keys(CATEGORIES) as Category[]).map((c) => ({ c, now: of(now, c), before: of(before, c) })).filter((x) => x.now || x.before).map((x) => ({ ...x, diff: sum([x.now, -x.before]) })).sort((a, b) => b.diff - a.diff)
  const share = (x: number) => (now.out > 0 ? `${Math.round((x / now.out) * 100)}% of spending` : 'Nothing recorded')
  const rise = rows[0]?.diff > 0 ? rows[0] : null
  if (!now.out && !now.events.length) return <Card className="p-10 text-center text-sm text-muted">No spending recorded for {fy} yet. Choose an earlier year above.</Card>
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Fixed costs" value={money(now.fixed.total)} note={share(now.fixed.total)} />
        <Tile label="Variable costs" value={money(now.variable.total)} note={share(now.variable.total)} />
        <Tile label="Average per event" value={n ? money(spent / n) : 'Not matched'} note={n ? `${n} events with a cost, prizes left out` : 'No costs are linked to events'} />
        <Tile label={`Biggest rise on ${last}`} value={before.out && rise ? CATEGORIES[rise.c] : 'None'} note={before.out && rise ? `Up ${money(rise.diff)} to ${money(rise.now)}` : `Compared with ${last}`} />
      </div>
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3"><h2 className="flex-1 text-base font-bold text-ink">Spending in {fy}</h2>
          <Segmented label="View by" value={by} onChange={setBy} options={[['type', 'Fixed or variable'], ['category', 'Category'], ['event', 'Event'], ['month', 'Month']]} /></div>

        {by === 'type' && <div className="grid gap-8 md:grid-cols-2">{([['Fixed', 'Comes up every year, however many events you run.', now.fixed, FIXED], ['Variable', 'Depends on which events you run and how big they are.', now.variable, VARIABLE]] as const).map(([name, about, part, colour]) => (
          <section key={name}><h3 className="text-sm font-bold text-ink">{name}, {money(part.total)}</h3><p className="mb-3 text-xs text-muted">{about}</p>
            <ul className="space-y-3">{part.by.map((x) => <li key={x.category}><div className="mb-1 flex justify-between gap-3 text-sm text-ink"><span>{CATEGORIES[x.category]}</span><b>{money(x.amount)}</b></div>
              <div className="h-2.5 rounded-sm bg-page"><div className="h-full rounded-r" style={{ width: `${(Math.max(0, x.amount) / Math.max(1, ...now.fixed.by.map((y) => y.amount), ...now.variable.by.map((y) => y.amount))) * 100}%`, background: colour }} /></div></li>)}</ul></section>))}</div>}

        {by === 'category' && <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className={th}>Category</th><th className={th}>{last}</th><th className={th}>{fy}</th><th className={th}>Change</th></tr></thead>
          <tbody>{rows.map((x) => <tr key={x.c} className="border-b border-rule text-ink"><td className={td}>{CATEGORIES[x.c]}</td><td className={cn(td, 'text-muted')}>{money(x.before)}</td><td className={td}>{money(x.now)}</td><td className={cn(td, 'font-semibold')}>{change(x.diff)}</td></tr>)}
            <tr className="font-bold text-ink"><td className={td}>Total</td><td className={td}>{money(before.out)}</td><td className={td}>{money(now.out)}</td><td className={td}>{change(sum([now.out, -before.out]))}</td></tr></tbody></table></div>}

        {by === 'event' && (now.events.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b border-line text-xs text-muted">{['Event', 'Food and drinks', 'Gifts', 'Other', 'Total cost', 'Prizes passed on'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>{now.events.map((e) => { const ev = events.find((x) => x.id === e.id); return (
            <tr key={e.id} className="border-b border-rule text-ink"><td className={td}><Link href={`/events/${e.id}`} className="text-link hover:underline">{ev?.name ?? 'Deleted event'}</Link>{ev && <span className="block text-xs text-muted">{fmtDay(ev.event_date)}</span>}</td>
              {[e.food, e.gifts, e.other].map((x, i) => <td key={i} className={cn(td, 'text-muted')}>{x ? money(x) : ''}</td>)}<td className={cn(td, 'font-semibold')}>{money(e.total)}</td><td className={cn(td, 'text-muted')}>{e.prizes ? money(e.prizes) : ''}</td></tr>) })}
            <tr className="font-bold text-ink"><td className={td}>All events</td>{(['food', 'gifts', 'other', 'total', 'prizes'] as const).map((k) => <td key={k} className={td}>{money(sum(now.events.map((e) => e[k])))}</td>)}</tr></tbody></table></div>
          <p className="mt-3 text-xs text-muted">{now.variable.noEvent ? `${money(now.variable.noEvent)} of variable costs is not tied to an event. ` : ''}Prizes are paid for by sponsors and go to the winners, so they are not a cost. Events that cost nothing are left out. To move a cost, open its entry in Overview and choose the event.</p></>
          : <p className="py-10 text-center text-sm text-muted">No {fy} costs are linked to events yet. Open an entry in Overview and choose its event.</p>)}

        {by === 'month' && <>
          <div className="mb-3 flex gap-4">{([['Fixed', FIXED], ['Variable', VARIABLE]] as const).map(([l, c]) => <span key={l} className="flex items-center gap-1.5 text-xs text-muted"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</div>
          <ResponsiveContainer width="100%" height={240}><BarChart data={now.months} barCategoryGap="28%" margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#D5E0E7" /><XAxis dataKey="month" tick={{ fontSize: 11, fill: '#405A68' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#405A68' }} axisLine={false} tickLine={false} width={58} tickFormatter={(v) => money(Number(v))} />
            <Tooltip formatter={(v) => money(Number(v), true)} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #C3D2DB' }} itemStyle={{ color: '#0F2A38' }} cursor={{ fill: '#E9F0F4' }} />
            <Bar dataKey="fixed" name="Fixed" stackId="a" fill={FIXED} stroke="#fff" strokeWidth={1} maxBarSize={30} /><Bar dataKey="variable" name="Variable" stackId="a" fill={VARIABLE} stroke="#fff" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={30} /></BarChart></ResponsiveContainer>
          <table className="sr-only"><caption>Fixed and variable costs by month</caption><tbody>{now.months.map((m) => <tr key={m.month}><th>{m.month}</th><td>{money(m.fixed)}</td><td>{money(m.variable)}</td></tr>)}</tbody></table>
          <p className="mt-2 text-xs text-muted">By the date the money left the bank, which can be weeks after the event. Costs paid back after October show in October.</p></>}
      </Card>
    </div>
  )
}
