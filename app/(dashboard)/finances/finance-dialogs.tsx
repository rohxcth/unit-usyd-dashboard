'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ConfirmButton, ErrorNote, NativeSelect, Segmented, fieldLabel } from '@/components/ui/native'
import { send } from '@/lib/api'
import { CATEGORIES, money, readBankFile, sum, type BankFile, type Category, type Entry, type Start } from '@/lib/finance'
import { fmtDay, today } from '@/lib/org'

const Options = () => Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)
const wide = 'max-h-[90vh] overflow-y-auto'

export function EntryDialog({ entry, events, onClose, onDone }: { entry: Entry | null; events: { id: string; name: string }[]; onClose: () => void; onDone: () => void }) {
  const [way, setWay] = useState<'out' | 'in'>(entry && entry.amount > 0 ? 'in' : 'out'), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false)
  async function finish(call: ReturnType<typeof send>) {
    setBusy(true); const { error } = await call; setBusy(false)
    if (error) setError(error); else onDone()
  }
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)), amount = Math.abs(Number(f.amount)) * (way === 'in' ? 1 : -1)
    finish(send(entry ? 'PATCH' : 'POST', '/api/finances', { ...f, amount, ...(entry && { id: entry.id }) }))
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className={wide}>
      <DialogHeader><DialogTitle>{entry ? 'Edit entry' : 'Add entry'}</DialogTitle><DialogDescription>Leave out bank account numbers and other private details.</DialogDescription></DialogHeader>
      <form onSubmit={save} className="space-y-3">
        <Segmented label="Direction" value={way} onChange={setWay} options={[['out', 'Money out'], ['in', 'Money in']]} />
        <div className="grid grid-cols-2 gap-3">
          <label><span className={fieldLabel}>Amount ($)</span><Input name="amount" type="number" step="0.01" min="0.01" required defaultValue={entry ? Math.abs(entry.amount) : ''} /></label>
          <label><span className={fieldLabel}>Date</span><Input name="happened_on" type="date" required defaultValue={entry?.happened_on ?? today()} /></label>
        </div>
        <label className="block"><span className={fieldLabel}>What for</span><Input name="description" required maxLength={300} defaultValue={entry?.description} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label><span className={fieldLabel}>Category</span><NativeSelect name="category" aria-label="Category" className="w-full" defaultValue={entry?.category ?? 'uncategorised'}><Options /></NativeSelect></label>
          <label><span className={fieldLabel}>Event</span><NativeSelect name="event_id" aria-label="Event" className="w-full" defaultValue={entry?.event_id ?? ''}><option value="">None</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</NativeSelect></label>
        </div>
        <label className="block"><span className={fieldLabel}>Receipt link</span><Input name="receipt_url" type="url" placeholder="https://" defaultValue={entry?.receipt_url ?? ''} /></label>
        <label className="block"><span className={fieldLabel}>Note</span><Input name="note" defaultValue={entry?.note ?? ''} /></label>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex items-center gap-2 pt-2">{entry && <ConfirmButton label="Delete" onConfirm={() => finish(send('DELETE', '/api/finances', { id: entry.id }))} />}<span className="flex-1" /><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={busy}>Save</Button></div>
      </form>
    </DialogContent></Dialog>
  )
}

export function ImportDialog({ sponsors, hasStart, onClose, onDone }: { sponsors: string[]; hasStart: boolean; onClose: () => void; onDone: (message: string, year: number) => void }) {
  const [file, setFile] = useState<BankFile | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false)
  async function pick(f?: File) {
    setFile(null); setError(null)
    if (!f) return
    if (f.size > 4_000_000) return setError('That file is too big. Export a shorter period.')
    try { setFile(readBankFile(await f.text(), sponsors)) } catch (e) { setError(e instanceof Error ? e.message : 'That file could not be read.') }
  }
  const total = (up: boolean) => money(Math.abs(sum(file!.lines.filter((l) => l.amount > 0 === up).map((l) => l.amount))), true)
  const days = file?.lines.map((l) => l.happened_on).sort() ?? [], full = { day: 'numeric', month: 'short', year: 'numeric' } as const
  async function save() {
    setBusy(true); setError(null)
    const { data, error } = await send<{ added: number; repeated: number }>('POST', '/api/finances', { lines: file!.lines })
    if (error) { setBusy(false); return setError(error) }
    let start = ''
    if (!hasStart && file!.opening) {
      const r = await send('POST', '/api/finances/setup', { kind: 'start', amount: file!.opening.balance, on_date: file!.opening.on_date })
      start = r.error ? ' The starting balance was not saved, so set it under Balance and budgets.' : ' The starting balance was set from the file.'
    }
    onDone(`Added ${data!.added} ${data!.added === 1 ? 'entry' : 'entries'}.${data!.repeated ? ` ${data!.repeated} were already here.` : ''}${start}`, Number(days[days.length - 1].slice(0, 4)))
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className={`${wide} max-w-2xl`}>
      <DialogHeader><DialogTitle>Import bank file</DialogTitle><DialogDescription>In online banking, export the account&apos;s transactions as a CSV file, then choose it here. Nothing is saved until you check it.</DialogDescription></DialogHeader>
      <div className="space-y-4">
        <Input type="file" accept=".csv,text/csv" aria-label="Bank CSV file" onChange={(e) => pick(e.target.files?.[0])} />
        <ErrorNote>{error}</ErrorNote>
        {file && <>
          <div className="rounded-lg bg-wash p-3 text-sm text-ink">
            <p><b>{file.lines.length} transactions</b> from {fmtDay(days[0], full)} to {fmtDay(days[days.length - 1], full)}</p>
            <p>Money in {total(true)}, money out {total(false)}</p>
            {file.opening && <p>Balance before the first one: {money(file.opening.balance, true)}</p>}
            {file.skipped > 0 && <p className="font-semibold text-warn">{file.skipped} {file.skipped === 1 ? 'line' : 'lines'} could not be read and will be left out.</p>}
          </div>
          <div className="max-h-64 overflow-auto rounded-lg border border-line"><table className="w-full text-sm"><tbody>{file.lines.slice(0, 100).map((l) => (
            <tr key={l.import_key} className="border-b border-rule last:border-0"><td className="whitespace-nowrap px-3 py-1.5 text-muted">{fmtDay(l.happened_on)}</td><td className="px-1 py-1.5 text-ink">{l.description}<span className="block text-xs text-muted">{CATEGORIES[l.category]}</span></td><td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-ink">{money(l.amount, true)}</td></tr>))}</tbody></table></div>
          <p className="text-xs text-muted">{file.lines.length > 100 ? 'Showing the first 100. ' : ''}Categories are a first guess, and you can change them afterwards. Long account numbers are removed.</p>
        </>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!file || busy} onClick={save}>{busy ? 'Adding…' : file ? `Add ${file.lines.length}` : 'Add'}</Button></div>
      </div>
    </DialogContent></Dialog>
  )
}

export function SetupDialog({ start, plan, year, onClose }: { start: Start | null; plan: Partial<Record<Category, number>>; year: number; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false)
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>, calls: unknown[] = []
    if (f.balance !== '' && (Number(f.balance) !== start?.balance || f.on_date !== start?.on_date)) calls.push({ kind: 'start', amount: f.balance, on_date: f.on_date })
    for (const c of Object.keys(CATEGORIES)) if (f[c] !== undefined && f[c] !== '' && Number(f[c]) !== plan[c as Category]) calls.push({ kind: 'budget', year, category: c, amount: f[c] })
    setBusy(true)
    for (const body of calls) { const { error } = await send('POST', '/api/finances/setup', body); if (error) { setBusy(false); return setError(error) } }
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className={wide}>
      <DialogHeader><DialogTitle>Balance and budgets</DialogTitle><DialogDescription>The balance is what was in the bank at the start of that day, before any of its transactions.</DialogDescription></DialogHeader>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label><span className={fieldLabel}>Starting balance ($)</span><Input name="balance" type="number" step="0.01" defaultValue={start?.balance ?? ''} /></label>
          <label><span className={fieldLabel}>At the start of</span><Input name="on_date" type="date" required defaultValue={start?.on_date ?? `${year}-01-01`} /></label>
        </div>
        <fieldset><legend className="mb-2 text-sm font-bold text-ink">Spending budgets for {year}</legend>
          <div className="grid grid-cols-2 gap-3">{Object.entries(CATEGORIES).filter(([k]) => !['uncategorised', 'sponsorship', 'membership', 'grants'].includes(k)).map(([k, l]) => (
            <label key={k}><span className={fieldLabel}>{l} ($)</span><Input name={k} type="number" step="1" min="0" defaultValue={plan[k as Category] ?? ''} /></label>))}</div></fieldset>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={busy}>Save</Button></div>
      </form>
    </DialogContent></Dialog>
  )
}
