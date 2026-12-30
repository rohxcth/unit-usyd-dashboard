'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { CheckButton } from '@/components/tasks/task-list'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { SIGNED_FIELDS, STAGE_CONFIG, STAGE_ORDER, TONES, hasAction, type SignedKey, type Sponsor, type SponsorTab } from '@/lib/sponsors'
import { FirmLogo, FollowChip, NewContactNote } from './firm-row'

export interface TaskInfo { count: number; who: string; late: boolean }
type Key = 'name' | 'stage' | 'owner' | 'contact' | 'next' | 'follow' | 'tasks' | 'package' | 'notes' | 'director' | SignedKey

type Column = [Key, string, string]
const OPEN: Column[] = [
  ['name', 'Firm', ''], ['stage', 'Stage', ''], ['owner', 'Owner', ''], ['contact', 'Contact', 'hidden xl:table-cell'],
  ['next', 'Next step', 'hidden lg:table-cell'], ['follow', 'Follow up', ''], ['tasks', 'Open tasks', 'hidden md:table-cell'],
]
const SIGNED: Column[] = [
  ['name', 'Firm', ''], ['package', 'Package', 'hidden md:table-cell'], ...SIGNED_FIELDS.map(({ key, label }): Column => [key, label, '']),
  ['owner', 'Owner', 'hidden xl:table-cell'], ['next', 'Next step', 'hidden lg:table-cell'], ['follow', 'Follow up', ''],
]
// Other chapters run their own follow-ups, so show who to ask instead of our owner and next step.
const OTHER_CHAPTER: Column[] = [
  ['name', 'Firm', ''], ['package', 'Package', ''], ['contact', 'Contact', 'hidden md:table-cell'], ['director', 'Their director', 'hidden lg:table-cell'],
  ...SIGNED_FIELDS.map(({ key, label }): Column => [key, label, '']),
]
const INVITES: Column[] = [
  ['name', 'Firm', ''], ['contact', 'Contact', 'hidden md:table-cell'], ['notes', 'Notes', ''], ['owner', 'Owner', 'hidden lg:table-cell'],
  ['next', 'Next step', 'hidden xl:table-cell'], ['follow', 'Follow up', ''],
]
// Rejected firms have no next step, so that tab shows why not instead.
const REJECTED: Column[] = [
  ['name', 'Firm', ''], ['notes', 'Notes', ''], ['owner', 'Owner', ''], ['contact', 'Contact', 'hidden md:table-cell'], ['tasks', 'Open tasks', 'hidden md:table-cell'],
]
const COLUMNS: Record<SponsorTab, Column[]> = { pipeline: OPEN, outreach: OPEN, signed: SIGNED, invites: INVITES, rejected: REJECTED }
const optionOf = (f: Sponsor, key: SignedKey) => SIGNED_FIELDS.find((x) => x.key === key)!.options.findIndex(([k]) => k === f[key])
const progress = (f: Sponsor, key: SignedKey) => f[key] ? optionOf(f, key) : null
const noteOf = (f: Sponsor) => f.notes || f.last_activity

const CELL: Partial<Record<Key, string>> = {
  owner: 'whitespace-nowrap', director: 'whitespace-nowrap', follow: 'whitespace-nowrap', contact: 'max-w-[130px] truncate', next: 'max-w-[150px] truncate', tasks: 'max-w-[130px] text-xs', package: 'min-w-[140px]', notes: 'min-w-[180px] max-w-[320px]',
}

/** Blank values always sort to the bottom, whichever way the column is sorted. */
function compare(a: string | number | null | undefined, b: string | number | null | undefined, dir: number) {
  const noA = a === null || a === undefined || a === '', noB = b === null || b === undefined || b === ''
  if (noA || noB) return Number(noA) - Number(noB)
  return dir * (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)))
}

/** Give this a `key` of the tab, so each tab starts with its own sorting. */
export function SponsorTable({ firms, tasks, tab, otherChapter }: { firms: Sponsor[]; tasks: Map<string, TaskInfo>; tab: SponsorTab; otherChapter?: boolean }) {
  const columns = otherChapter && tab === 'signed' ? OTHER_CHAPTER : COLUMNS[tab]
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: otherChapter || tab === 'rejected' || tab === 'invites' ? 'name' : 'follow', dir: 1 })
  const value = (f: Sponsor) => ({
    name: f.name, stage: STAGE_ORDER.indexOf(f.status), owner: f.owner?.full_name, contact: f.contact_name, next: f.next_action,
    package: f.package, notes: noteOf(f), director: f.chapter_director,
    contract_status: progress(f, 'contract_status'), invoice_status: progress(f, 'invoice_status'), payment_status: progress(f, 'payment_status'),
    follow: f.flag === 'replyneeded' ? '0' : f.follow_up_date, tasks: tasks.get(f.id)?.count,
  })[sort.key]
  const rows = [...firms].sort((a, b) => compare(value(a), value(b), sort.dir) || a.name.localeCompare(b.name))

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-sm">
      <table className="w-full min-w-[620px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-navy">
            <th className="w-10 py-2.5 pl-4"><span className="sr-only">Mark next step done</span></th>
            {columns.map(([key, label, hide]) => {
              const on = sort.key === key, Arrow = sort.dir === 1 ? ArrowUp : ArrowDown
              return (
                <th key={key} scope="col" aria-sort={on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className={cn('px-3 py-2.5', hide)}>
                  <button type="button" onClick={() => setSort({ key, dir: on && sort.dir === 1 ? -1 : 1 })}
                    className={cn('inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold', 'focus-visible:outline-white', on ? 'text-white underline underline-offset-4' : 'text-white/90 hover:text-white')}>
                    {label}{on && <Arrow className="h-3 w-3" />}
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">{rows.map((f) => <Row key={f.id} firm={f} tasks={tasks.get(f.id)} columns={columns} />)}</tbody>
      </table>
    </div>
  )
}

function Row({ firm: f, tasks, columns }: { firm: Sponsor; tasks?: TaskInfo; columns: Column[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  const stage = STAGE_CONFIG[f.status]
  async function done() {
    setBusy(true)
    const { error } = await send('POST', '/api/sponsors/done', { sponsorId: f.id })
    setBusy(false); setError(error); router.refresh()
  }
  function cell(key: Key) {
    switch (key) {
      case 'name': return (
        <>
          <Link href={`/sponsors/${f.id}`} className="flex min-w-[150px] items-center gap-2.5 font-semibold hover:text-link lg:min-w-[190px]">
            <FirmLogo firm={f} size="h-8 w-8" />
            <span className="min-w-0 max-w-[280px]">{f.name}<NewContactNote firm={f} /></span>
          </Link>
          {error && <span role="alert" className="block text-xs text-bad">{error}</span>}
        </>
      )
      case 'stage': return <span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', stage.badge, stage.text)}>{stage.label}</span>
      case 'owner': return f.owner?.full_name ?? <span className="text-muted">Unassigned</span>
      case 'contact': return <span title={f.contact_name ?? undefined}>{f.contact_name}</span>
      case 'next': return <span title={f.next_action ?? undefined}>{f.next_action}</span>
      case 'package': return f.package
      case 'director': return f.chapter_director
      case 'contract_status': case 'invoice_status': case 'payment_status': {
        const option = SIGNED_FIELDS.find((x) => x.key === key)!.options[optionOf(f, key)]
        return option ? <span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', TONES[option[2]])}>{option[1]}</span> : <span className="text-xs text-muted">Not set</span>
      }
      case 'notes': return <span className="line-clamp-2" title={noteOf(f) ?? undefined}>{noteOf(f)}</span>
      case 'follow': return <FollowChip firm={f} />
      case 'tasks': return tasks && <span title={tasks.who} className={cn('block truncate', tasks.late ? 'font-semibold text-bad' : 'text-muted')}>{tasks.count} · {tasks.who}</span>
    }
  }
  return (
    <tr className={cn('hover:bg-wash', busy && 'opacity-60')}>
      <td className="py-2.5 pl-4 align-middle">
        {hasAction(f) && <CheckButton on={false} disabled={busy} label={`Mark done: ${f.next_action || 'follow-up'} (${f.name})`} onClick={done} />}
      </td>
      {columns.map(([key, , hide]) => <td key={key} className={cn('px-3 py-2.5 text-ink', hide, CELL[key])}>{cell(key)}</td>)}
    </tr>
  )
}
