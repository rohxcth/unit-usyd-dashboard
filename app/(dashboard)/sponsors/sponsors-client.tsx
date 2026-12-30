'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, Plus, Search, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorNote, NativeSelect, Segmented, fieldLabel } from '@/components/ui/native'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { useStoredList } from '@/lib/use-stored'
import { canSeeSponsors, isOverdue, personName, taskPeople, type Person } from '@/lib/org'
import { CATEGORIES, LISTS, STAGE_CONFIG, followUpOverdue, isClosed, needsActionToday, needsAttention, type Sponsor, type SponsorList, type SponsorStatus } from '@/lib/sponsors'
import { FirmRow } from './firm-row'
import type { Task } from '@/types'

const STAGE_ORDER: SponsorStatus[] = ['in_discussion', 'reviewing', 'sent_awaiting', 'send_out', 'find_contact', 'review_draft', 'first_draft', 'signed', 'declined']

export function SponsorsClient({ firms, tasks, people }: { firms: Sponsor[]; tasks: Task[]; people: Person[] }) {
  const [list, setList] = useState<SponsorList | 'all'>('all')
  const [search, setSearch] = useState(''), [owner, setOwner] = useState(''), [attention, setAttention] = useState(false)
  const [collapsed, setCollapsed] = useStoredList('sponsor-collapsed', ['signed', 'declined'])
  function toggle(stage: string) {
    setCollapsed(collapsed.includes(stage) ? collapsed.filter((s) => s !== stage) : [...collapsed, stage])
  }

  const inList = firms.filter((f) => list === 'all' || f.list === list)
  const q = search.trim().toLowerCase()
  const shown = inList.filter((f) => (!owner || (owner === 'none' ? !f.owner_id : f.owner_id === owner))
    && (!attention || needsAttention(f))
    && (!q || [f.name, f.contact_name, f.contact_email, f.next_action, f.notes, f.contact_notes, f.industry, f.last_activity].some((v) => v?.toLowerCase().includes(q))))
  const byUrgency = (a: Sponsor, b: Sponsor) => Number(followUpOverdue(b)) - Number(followUpOverdue(a))
    || (a.follow_up_date ?? '9').localeCompare(b.follow_up_date ?? '9') || (a.priority ?? 9) - (b.priority ?? 9) || a.name.localeCompare(b.name)
  const urgent = shown.filter(needsActionToday).sort((a, b) => Number(b.flag === 'replyneeded') - Number(a.flag === 'replyneeded') || byUrgency(a, b))

  const taskInfo = (f: Sponsor) => {
    const own = tasks.filter((t) => t.sponsor_id === f.id)
    return own.length ? { count: own.length, late: own.some(isOverdue), who: [...new Set(own.flatMap((t) => taskPeople(t, people)))].map((id) => personName(id, people)).join(', ') } : undefined
  }
  const stats: [string, number, boolean?][] = [
    ['Firms', inList.length],
    ['Sent or in talks', inList.filter((f) => ['sent_awaiting', 'reviewing', 'in_discussion'].includes(f.status)).length],
    ['Signed', inList.filter((f) => f.status === 'signed').length],
    ['Overdue follow-ups', inList.filter(followUpOverdue).length, true],
    ['Flagged', inList.filter((f) => f.flag && !isClosed(f)).length],
    ['Unassigned', inList.filter((f) => !f.owner_id && !isClosed(f)).length],
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="List" value={list} onChange={setList}
          options={[['all', `All ${firms.length}`], ...LISTS.map(([k, l]) => [k, `${l} ${firms.filter((f) => f.list === k).length}`] as [SponsorList, string])]} />
        <Link href="/sponsors/tracker" className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#0070A2] hover:underline"><TrendingUp className="h-4 w-4" />Progress tracker</Link>
      </div>
      <AddFirm list={list === 'all' ? 'new' : list} people={people} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search firm, contact, next step or notes" aria-label="Search sponsors" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">All owners</option>
          {people.filter((p) => firms.some((f) => f.owner_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          <option value="none">Unassigned</option>
        </NativeSelect>
        <button type="button" aria-pressed={attention} onClick={() => setAttention(!attention)}
          className={cn('h-9 rounded-lg border px-3 text-sm font-medium', attention ? 'border-[#C42B2A] bg-[#FFE0EB] text-[#C42B2A]' : 'border-slate-200 bg-white text-[#5B76A6]')}>Needs attention</button>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#5B76A6]">
        {stats.filter(([, n], i) => n > 0 || i < 3).map(([l, n, warn]) => <span key={l} className={cn(warn && 'text-[#C42B2A]')}>{l} <b className={cn(!warn && 'text-[#343C6A]')}>{n}</b></span>)}
      </p>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-[#343C6A]">Needs action today <span className="text-xs font-normal text-[#5B76A6]">{urgent.length}</span></h2>
        {urgent.length ? <div className="mt-1 divide-y divide-[#EEF3F8]">{urgent.map((f) => <FirmRow key={f.id} firm={f} showStage showAction tasks={taskInfo(f)} />)}</div>
          : <p className="mt-1 text-sm text-[#5B76A6]">Nothing overdue or due today.</p>}
      </Card>

      {STAGE_ORDER.map((stage) => {
        const items = shown.filter((f) => f.status === stage).sort(byUrgency)
        if (!items.length) return null
        // Searching or filtering opens every group so matches are never hidden.
        const open = !!q || !!owner || attention || !collapsed.includes(stage), late = items.filter(followUpOverdue).length
        return (
          <Card key={stage} className="overflow-hidden">
            <button type="button" aria-expanded={open} onClick={() => toggle(stage)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-[#F9FBFD]">
              <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', STAGE_CONFIG[stage].badge, STAGE_CONFIG[stage].text)}>{STAGE_CONFIG[stage].label}</span>
              <span className="text-xs text-[#5B76A6]">{items.length}</span>
              {late > 0 && <span className="text-xs font-semibold text-[#C42B2A]">{late} overdue</span>}
              <ChevronDown className={cn('ml-auto h-4 w-4 text-[#718EBF] transition-transform', open && 'rotate-180')} />
            </button>
            {open && <div className="divide-y divide-[#EEF3F8] px-4 pb-2">{items.map((f) => <FirmRow key={f.id} firm={f} tasks={taskInfo(f)} />)}</div>}
          </Card>
        )
      })}
      {!shown.length && <Card className="p-8 text-center text-sm text-[#5B76A6]">{firms.length ? 'No firms match.' : 'No firms yet. Add the first one above.'}</Card>}
    </div>
  )
}

function AddFirm({ list, people }: { list: SponsorList; people: Person[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', list, owner_id: '', category: 'Not-Signed' })
  if (!open) return <Button onClick={() => { setForm({ name: '', list, owner_id: '', category: list === 'national' ? 'National' : 'Not-Signed' }); setOpen(true) }}><Plus className="h-4 w-4" />Add firm</Button>
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const { data, error } = await send('POST', '/api/sponsors', form)
    setSaving(false); setError(error)
    if (data) router.push(`/sponsors/${data.id}`)
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-[#D0DDE8] bg-[#F9FBFD] p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[200px] flex-1"><span className={fieldLabel}>Firm</span><Input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label><span className={fieldLabel}>List</span><NativeSelect value={form.list} onChange={(e) => setForm({ ...form, list: e.target.value as SponsorList })}>{LISTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></label>
        <label><span className={fieldLabel}>Category</span><NativeSelect value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect></label>
        <label><span className={fieldLabel}>Owner</span><NativeSelect value={form.owner_id} onChange={(e) => setForm({ ...form, owner_id: e.target.value })}><option value="">Unassigned</option>{people.filter((p) => p.status === 'active' && canSeeSponsors(p)).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</NativeSelect></label>
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add firm'}</Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </form>
  )
}
