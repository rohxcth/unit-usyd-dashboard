'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ConfirmButton, ErrorNote, Segmented } from '@/components/ui/native'
import { send } from '@/lib/api'
import { balanceOf, fyName, money, outlook, sum, yearOf, type Entry, type PlanLine, type Prospect, type Start, type Summary } from '@/lib/finance'
import { cn } from '@/lib/utils'
import { Tile } from './finances-client'

const SECTIONS = [['fixed', 'Fixed costs'], ['event', 'Events'], ['other', 'Other']] as const

export function BudgetView({ entries, plan, prospects, start, now, year, thisYear, canEdit }: {
  entries: Entry[]; plan: PlanLine[]; prospects: Prospect[]; start: Start | null; now: Summary; year: number; thisYear: number; canEdit: boolean
}) {
  const router = useRouter(), fy = fyName(year)
  const [level, setLevel] = useState<'confirmed' | 'likely' | 'possible'>('likely'), [error, setError] = useState<string | null>(null), [adding, setAdding] = useState<string | null>(null)
  if (!plan.length && year !== thisYear) return <Card className="p-10 text-center text-sm text-muted">There is no budget for {fy}. Choose {fyName(thisYear)} above.</Card>
  const o = outlook(prospects, plan.filter((p) => p.section === 'income')), total = (k: string) => sum(plan.filter((p) => p.section === k).map((p) => p.amount))
  const costs = sum([total('fixed'), total('event'), total('other')]), reserve = total('reserve'), grants = total('grant')
  const opening = balanceOf(start, entries.filter((e) => yearOf(e) < year)) ?? 0
  const left = (income: number) => sum([opening, income, -costs, -reserve]), sponsors = o[level], counted = level === 'confirmed' ? 0 : grants, income = sum([sponsors, counted])
  const spent = { fixed: now.fixed.total, event: sum(now.events.map((e) => e.total)), other: now.variable.noEvent }
  const granted = now.income.find((x) => x.category === 'grants')?.amount ?? 0
  async function call(method: 'POST' | 'DELETE', body: Record<string, unknown>) {
    const { error } = await send(method, '/api/finances/plan', body)
    setError(error); if (!error) { setAdding(null); router.refresh() }
  }
  const step = 'flex justify-between gap-4 border-b border-rule py-2 text-sm text-ink'
  const guessBox = (p: (typeof o.groups.unpriced)[number]) => (
    <Input key={p.guess?.amount ?? 'none'} type="number" min="0" step="1" placeholder="$" aria-label={`Estimate for ${p.name}`} className="h-8 w-24 text-right" defaultValue={p.guess?.amount || ''}
      onBlur={(e) => { const n = Number(e.target.value || 0); if (n !== (p.guess?.amount ?? 0)) call('POST', p.guess ? { id: p.guess.id, amount: n } : { year, section: 'income', name: p.name, amount: n }) }} />)
  const line = (p: PlanLine) => (
    <li key={p.id} className="flex items-center gap-3 border-b border-rule py-1.5 text-sm last:border-0">
      <span className="min-w-0 flex-1 text-ink">{p.name}{p.note && <span className="block text-xs text-muted">{p.note}</span>}</span>
      {canEdit ? <><Input key={p.amount} type="number" min="0" step="1" aria-label={`Budget for ${p.name}`} className="h-8 w-24 text-right" defaultValue={p.amount} onBlur={(e) => { if (e.target.value !== '' && Number(e.target.value) !== p.amount) call('POST', { id: p.id, amount: e.target.value }) }} />
        {p.section !== 'reserve' && <ConfirmButton label="Remove" onConfirm={() => call('DELETE', { id: p.id })} />}</> : <span className="tabular-nums text-ink">{money(p.amount)}</span>}
    </li>)
  const addLine = (k: string) => canEdit && (adding === k ? (
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); call('POST', { ...Object.fromEntries(new FormData(e.currentTarget)), section: k, year }) }}>
      <Input name="name" required maxLength={120} aria-label="Name" placeholder="Name" className="min-w-32 flex-1" /><Input name="amount" type="number" min="0" step="1" required aria-label="Amount" placeholder="$" className="w-24" /><Button>Add</Button><Button type="button" variant="ghost" onClick={() => setAdding(null)}>Cancel</Button></form>)
    : <Button variant="secondary" className="mt-3" onClick={() => setAdding(k)}><Plus className="h-4 w-4" />Add line</Button>)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-semibold text-ink">Count income that is</span>
        <Segmented label="Income to count" value={level} onChange={setLevel} options={[['confirmed', 'Confirmed only'], ['likely', 'Plus likely'], ['possible', 'Plus possible']]} /></div>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Expected income" value={money(income)} note={level === 'confirmed' ? 'Confirmed sponsors only' : `${money(o.confirmed)} confirmed, ${money(counted)} from grants`} />
        <Tile label="Planned costs" value={money(costs)} note={`${money(total('fixed'))} fixed, ${money(total('event'))} events`} />
        <Tile label="Income less costs" value={money(sum([income, -costs]))} note={income < costs ? 'Covered from savings' : 'Adds to savings'} />
        <Tile label="Left to play with" value={money(left(income))} note={`After planned costs and a ${money(reserve)} reserve`} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="space-y-5"><Card className="p-5"><h2 className="mb-2 text-base font-bold text-ink">How that is worked out</h2>
          <p className={step}><span>In the bank at the start of {fy}</span><span className="tabular-nums">{money(opening)}</span></p>
          <p className={step}><span>Expected sponsor income</span><span className="tabular-nums">+{money(sponsors)}</span></p>
          <p className={step}><span>Expected grants</span><span className="tabular-nums">+{money(counted)}</span></p>
          {SECTIONS.map(([k, l]) => <p key={k} className={step}><span>{l}</span><span className="tabular-nums">-{money(total(k))}</span></p>)}
          <p className={step}><span>Reserve to keep untouched</span><span className="tabular-nums">-{money(reserve)}</span></p>
          <p className={cn(step, 'border-0 font-bold')}><span>Left to play with</span><span className="tabular-nums">{money(left(income))}</span></p>
          {plan.filter((p) => p.section === 'reserve').length > 0 && <ul className="mt-2">{plan.filter((p) => p.section === 'reserve').map(line)}</ul>}
        </Card>
        <Card className="p-5"><div className="flex flex-wrap items-center gap-3"><h2 className="flex-1 text-base font-bold text-ink">Grants, {money(grants)}</h2><span className="text-xs text-muted">{money(granted)} received so far</span></div>
          <p className="mb-2 text-xs text-muted">Not approved yet, so these are left out when you choose Confirmed only.</p>
          <ul>{plan.filter((p) => p.section === 'grant').map(line)}</ul>{addLine('grant')}
        </Card></div>
        <Card className="p-5"><h2 className="text-base font-bold text-ink">Sponsor income</h2><p className="mb-3 text-xs text-muted">Fees and stages come from the Sponsors page, so this updates by itself. {money(now.in)} has reached the bank so far. Prize money is left out here and in the costs, because sponsors pay it on top and it goes to the winners.</p>
          {([['confirmed', 'Confirmed', o.confirmed], ['likely', 'Likely: agreed in principle or in discussion', sum([o.likely, -o.confirmed])], ['possible', 'Possible: still reviewing, or may grow', sum([o.possible, -o.likely])]] as const).map(([k, l, n]) => (
            <section key={k} className="mb-4"><h3 className="flex justify-between gap-3 border-b border-line pb-1 text-sm font-bold text-ink"><span>{l}</span><span className="tabular-nums">{money(n)}</span></h3>
              <ul>{o.groups[k].map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-1 text-sm text-ink"><span>{p.name}{p.agreed !== null && ', extra'}{p.guess && <span className="block text-xs text-muted">{p.agreed === null ? 'Estimate, no fee agreed.' : `${money(p.fee!.amount)} more than the ${money(p.agreed)} agreed, if the total reaches ${money(p.guess.amount)}.`} {p.guess.note}</span>}</span>{p.guess && canEdit ? <span className="flex items-center gap-2">{p.agreed !== null && <span className="text-xs text-muted">Total</span>}{guessBox(p)}</span> : <span className="tabular-nums">{money(p.fee!.amount)}</span>}</li>)}</ul></section>))}
          {o.groups.unpriced.length > 0 && <section><h3 className="border-b border-line pb-1 text-sm font-bold text-ink">Talking to us, no fee yet</h3>
            <p className="py-1 text-xs text-muted">Not counted.{canEdit && ' Type an estimate to include one.'} A fee on the Sponsors page replaces the estimate.</p>
            <ul>{o.groups.unpriced.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-1 text-sm text-ink"><span>{p.name}</span>{canEdit && guessBox(p)}</li>)}</ul></section>}
        </Card>
        {SECTIONS.map(([k, l]) => <Card key={k} className={cn('p-5', k === 'event' && 'xl:row-span-2')}>
          <div className="mb-2 flex flex-wrap items-center gap-3"><h2 className="flex-1 text-base font-bold text-ink">{l}, {money(total(k))}</h2><span className="text-xs text-muted">{money(spent[k])} spent so far</span></div>
          <ul>{plan.filter((p) => p.section === k).map(line)}</ul>
          {addLine(k)}
        </Card>)}
      </div>
    </div>
  )
}
