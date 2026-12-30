'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ErrorNote, NativeSelect } from '@/components/ui/native'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { fmtDay, fmtStamp } from '@/lib/org'
import { SIGNED_FIELDS, STAGE_CONFIG, type SponsorStatus } from '@/lib/sponsors'

export interface AutoRow {
  id: string; source: 'email' | 'sheet'; sponsor_id: string | null; title: string; summary: string
  changes: Record<string, [string | null, string | null]>; proposal: Record<string, string> | null; added_firm: boolean
  state: 'applied' | 'review' | 'accepted' | 'ignored' | 'undone'; created_at: string
}
export interface SyncRow { source: string; checked_at: string | null; error: string | null }

const FIELD: Record<string, string> = { status: 'Stage', follow_up_date: 'Follow up', package: 'Package', contact_name: 'Contact', contact_email: 'Contact email', chapter_director: 'Director', emailed_on: 'First emailed', chased_on: 'Followed up', new_contact_reason: 'New contact needed' }
const show = (key: string, v: string | null) => !v ? 'blank' : key === 'status' ? STAGE_CONFIG[v as SponsorStatus]?.label ?? v : ['follow_up_date', 'emailed_on', 'chased_on'].includes(key) ? fmtDay(v) : v
const STATE: Partial<Record<AutoRow['state'], string>> = { undone: 'Undone', ignored: 'Ignored', accepted: 'Accepted' }

function question(p: Record<string, string>) {
  if (p.status) return `Move to ${STAGE_CONFIG[p.status as SponsorStatus].label}`
  return p.contract_status ? `Mark ${SIGNED_FIELDS[0].label.toLowerCase()} signed` : 'Mark as paid'
}

/** What the inbox and spreadsheet checks changed by themselves, and the few things they leave to a person. */
export function AutoUpdates({ waiting, recent, checks, firms }: { waiting: AutoRow[]; recent: AutoRow[]; checks: SyncRow[]; firms: { id: string; name: string }[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false), [busy, setBusy] = useState<string | null>(null), [error, setError] = useState<string | null>(null)
  const [picks, setPicks] = useState<Record<string, string>>({})
  // Stays out of the way until automatic updates are connected.
  if (!waiting.length && !recent.length && !checks.length) return null

  async function act(id: string, action: 'undo' | 'accept' | 'ignore') {
    setBusy(id)
    const { error } = await send('POST', '/api/auto-updates', { id, action, sponsorId: picks[id] })
    setBusy(null); setError(error); router.refresh()
  }
  const last = checks.map((c) => c.checked_at).filter((c): c is string => !!c).sort().at(-1)

  return (
    <Card className="p-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 text-left">
        <span className="text-base font-bold text-navy">Automatic updates</span>
        {waiting.length > 0 && <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn">{waiting.length} for you</span>}
        <span className="ml-auto text-xs text-muted">{last ? `Last checked ${fmtStamp(last)}` : 'Not checked yet'}</span>
        <ChevronDown className={cn('h-4 w-4 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {checks.filter((c) => c.error).map((c) => <div key={c.source} className="mt-3"><ErrorNote>{c.source === 'email' ? 'Inbox check: ' : 'Spreadsheet check: '}{c.error}</ErrorNote></div>)}
      {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}

      {waiting.length > 0 && (
        <ul className="mt-3 divide-y divide-rule border-t border-rule">
          {waiting.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
              <Text row={u} />
              <div className="flex flex-wrap items-center gap-2">
                {!u.sponsor_id && (
                  <NativeSelect aria-label={`Firm for: ${u.title}`} className="max-w-[200px]" value={picks[u.id] ?? ''} onChange={(e) => setPicks({ ...picks, [u.id]: e.target.value })}>
                    <option value="">Choose a firm</option>{firms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </NativeSelect>
                )}
                {(!u.sponsor_id || u.proposal) && <Button size="sm" disabled={busy === u.id || (!u.sponsor_id && !picks[u.id])} onClick={() => act(u.id, 'accept')}>{u.sponsor_id && u.proposal ? question(u.proposal) : 'Save to firm'}</Button>}
                <Button size="sm" variant="outline" disabled={busy === u.id} onClick={() => act(u.id, 'ignore')}>{u.sponsor_id && !u.proposal ? 'Done' : 'Ignore'}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <div className="mt-3 border-t border-rule pt-3">
          <h3 className="text-xs font-semibold text-muted">Recent changes</h3>
          {!recent.length && <p className="py-3 text-sm text-muted">Nothing has changed by itself yet.</p>}
          <ul className="divide-y divide-rule">
            {recent.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
                <Text row={u} />
                {u.state === 'applied'
                  ? <Button size="sm" variant="outline" disabled={busy === u.id} aria-label={`Undo: ${u.title}`} onClick={() => act(u.id, 'undo')}><Undo2 className="h-3.5 w-3.5" />{u.added_firm ? 'Remove firm' : 'Undo'}</Button>
                  : <span className="text-xs font-semibold text-muted">{STATE[u.state]}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function Text({ row: u }: { row: AutoRow }) {
  const changes = Object.entries(u.changes)
  return (
    <div className="min-w-[220px] flex-1 text-sm">
      {u.sponsor_id ? <Link href={`/sponsors/${u.sponsor_id}`} className="font-semibold hover:text-link hover:underline">{u.title}</Link> : <span className="font-semibold">{u.title}</span>}
      <span className="block text-ink">{u.summary}</span>
      {changes.length > 0 && !u.added_firm && <span className="block text-xs text-muted">{changes.map(([k, [a, b]]) => `${FIELD[k] ?? k}: ${show(k, a)} → ${show(k, b)}`).join(' · ')}</span>}
    </div>
  )
}
