'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Plus, Search, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorNote, NativeSelect, Segmented, fieldLabel } from '@/components/ui/native'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { canSeeSponsors, isOverdue, personName, taskPeople, type Person } from '@/lib/org'
import { CATEGORIES, CHAPTERS, HOME_CHAPTER, LISTS, SPONSOR_TABS, STAGE_CONFIG, followUpOverdue, needsActionToday, needsAttention, newContactReason, tabOf, type Chapter, type Sponsor, type SponsorList, type SponsorStatus, type SponsorTab } from '@/lib/sponsors'
import { SponsorTable, type TaskInfo } from './sponsor-table'
import type { Task } from '@/types'

export function SponsorsClient({ firms, tasks, people }: { firms: Sponsor[]; tasks: Task[]; people: Person[] }) {
  // The tab lives in the address, so going back from a firm returns to the same tab.
  const param = useSearchParams().get('tab')
  const tab = SPONSOR_TABS.find((t) => t.key === param) ?? SPONSOR_TABS[1]
  const open = tab.key !== 'rejected'
  const [list, setList] = useState('')
  const [search, setSearch] = useState(''), [owner, setOwner] = useState(''), [attention, setAttention] = useState(false)
  const [stage, setStage] = useState(''), [todayOnly, setTodayOnly] = useState(false), [newContact, setNewContact] = useState(false)

  function changeTab(key: SponsorTab) {
    setStage('')
    window.history.replaceState(null, '', `?tab=${key}`)
  }

  const q = search.trim().toLowerCase()
  // Search, list and owner apply to every tab, so each tab's number shows where the matches are.
  const found = firms.filter((f) => (!list || f.list === list) && (!owner || (owner === 'none' ? !f.owner_id : f.owner_id === owner))
    && (!q || [f.name, f.contact_name, f.contact_email, f.next_action, f.notes, f.contact_notes, f.industry, f.last_activity, f.chapter, f.chapter_director].some((v) => v?.toLowerCase().includes(q))))
  const needContact = found.filter(newContactReason).length
  // This one spans every tab too, because these firms sit in both Pipeline and Outreach.
  const matches = newContact ? found.filter(newContactReason) : found
  const inTab = matches.filter((f) => tabOf(f) === tab.key)
  const shown = inTab.filter((f) => !open || ((!attention || needsAttention(f)) && (!stage || f.status === stage) && (!todayOnly || needsActionToday(f))))
  const urgent = inTab.filter(needsActionToday).length

  const taskInfo = new Map<string, TaskInfo>()
  for (const f of shown) {
    const own = tasks.filter((t) => t.sponsor_id === f.id)
    if (own.length) taskInfo.set(f.id, { count: own.length, late: own.some(isOverdue), who: [...new Set(own.flatMap((t) => taskPeople(t, people)))].map((id) => personName(id, people)).join(', ') })
  }
  const stats: [string, number, boolean?][] = open ? [
    ['Overdue follow-ups', inTab.filter(followUpOverdue).length, true],
    ['Flagged', inTab.filter((f) => f.flag).length],
    ['Unassigned', inTab.filter((f) => !f.owner_id && f.chapter === HOME_CHAPTER).length],
  ] : []

  // Confirmed always lists every chapter. Other tabs only split up once another chapter has a firm there.
  const filtering = shown.length < firms.filter((f) => tabOf(f) === tab.key).length
  const split = shown.some((f) => f.chapter !== HOME_CHAPTER) || (tab.key === 'signed' && !filtering)
  const sections = split ? CHAPTERS.map((c) => ({ chapter: c, firms: shown.filter((f) => f.chapter === c) })).filter((s) => s.firms.length || (tab.key === 'signed' && !filtering)) : []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Sponsor tabs" value={tab.key} onChange={changeTab} size="lg"
          options={SPONSOR_TABS.map((t) => [t.key, `${t.label} ${matches.filter((f) => tabOf(f) === t.key).length}`])} />
        <Link href="/sponsors/tracker" className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-link hover:underline"><TrendingUp className="h-4 w-4" />Progress tracker</Link>
      </div>
      <AddFirm people={people} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="Search firm, contact, next step or notes" aria-label="Search sponsors" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">All owners</option>
          {people.filter((p) => firms.some((f) => f.owner_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          <option value="none">Unassigned</option>
        </NativeSelect>
        <NativeSelect aria-label="List" value={list} onChange={(e) => setList(e.target.value)}>
          <option value="">All lists</option>
          {LISTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
        {tab.stages.length > 1 && (
          <NativeSelect aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">All stages</option>
            {tab.stages.map((s) => <option key={s} value={s}>{STAGE_CONFIG[s].label}</option>)}
          </NativeSelect>
        )}
        {open && <>
          <button type="button" aria-pressed={todayOnly} onClick={() => setTodayOnly(!todayOnly)}
            className={cn('h-9 rounded-lg border px-3 text-sm font-medium', todayOnly ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-muted')}>Needs action today {urgent}</button>
          <button type="button" aria-pressed={attention} onClick={() => setAttention(!attention)}
            className={cn('h-9 rounded-lg border px-3 text-sm font-medium', attention ? 'border-bad bg-bad text-white' : 'border-line-strong bg-white text-muted')}>Needs attention</button>
        </>}
        {(needContact > 0 || newContact) && <button type="button" aria-pressed={newContact} onClick={() => setNewContact(!newContact)}
          title="Counts every tab. The tab numbers show where they are."
          className={cn('h-9 rounded-lg border px-3 text-sm font-medium', newContact ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-muted')}>Find a new contact {needContact}</button>}
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span>{tab.hint}</span>
        {stats.filter(([, n]) => n > 0).map(([l, n, warn]) => <span key={l} className={cn(warn && 'text-bad')}>{l} <b className={cn(!warn && 'text-ink')}>{n}</b></span>)}
      </p>

      {sections.map((s) => (
        <section key={`${tab.key}-${s.chapter}`} aria-label={`UNIT ${s.chapter}`} className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-navy"><span aria-hidden className="h-4 w-1 bg-aqua" />UNIT {s.chapter} <span className="font-normal text-muted">{s.firms.length}</span></h2>
          {s.firms.length > 0
            ? <SponsorTable tab={tab.key} firms={s.firms} tasks={taskInfo} otherChapter={s.chapter !== HOME_CHAPTER} />
            : <Card className="p-4 text-sm text-muted">No confirmed sponsors added yet.</Card>}
        </section>
      ))}
      {!split && shown.length > 0 && <SponsorTable key={tab.key} tab={tab.key} firms={shown} tasks={taskInfo} />}
      {!split && !shown.length && <Card className="p-8 text-center text-sm text-muted">{firms.some((f) => tabOf(f) === tab.key) ? 'No firms match in this tab.' : `No firms in ${tab.label} yet. Firms move here when their stage changes.`}</Card>}
    </div>
  )
}

const ADD_TO: [SponsorStatus, string][] = [['first_draft', 'Outreach'], ['signed', 'Confirmed'], ['invite', 'Invites']]
const BLANK = { name: '', list: 'new' as SponsorList, owner_id: '', category: 'Not-Signed', chapter: HOME_CHAPTER, status: 'first_draft' as SponsorStatus }

function AddFirm({ people }: { people: Person[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(BLANK)
  if (!open) return <Button onClick={() => { setForm(BLANK); setOpen(true) }}><Plus className="h-4 w-4" />Add firm</Button>
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const { data, error } = await send('POST', '/api/sponsors', form)
    setSaving(false); setError(error)
    if (data) router.push(`/sponsors/${data.id}`)
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line-strong bg-wash p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[200px] flex-1"><span className={fieldLabel}>Firm</span><Input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label><span className={fieldLabel}>Add to</span><NativeSelect value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as SponsorStatus })}>{ADD_TO.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></label>
        <label><span className={fieldLabel}>Chapter</span><NativeSelect value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value as Chapter })}>{CHAPTERS.map((c) => <option key={c}>{c}</option>)}</NativeSelect></label>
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
