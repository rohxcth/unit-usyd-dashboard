'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmButton, ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { TaskForm } from '@/components/tasks/task-form'
import { TaskList } from '@/components/tasks/task-list'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { assignable, canSeeSponsors, fmtStamp, personName, type Person } from '@/lib/org'
import { CATEGORIES, CHAPTERS, FLAGS, HOME_CHAPTER, LISTS, NEXT_STAGE, PIPELINE_STAGES, SIGNED_FIELDS, STAGE_CONFIG, STAGE_ORDER, hasAction, isClosed, newContactReason, tabOf, type Sponsor, type SponsorLog } from '@/lib/sponsors'
import { FirmLogo } from '../firm-row'
import type { Task } from '@/types'

type Save = (changes: Partial<Sponsor>) => Promise<void>

/** Saves when you leave the field. The key resets it if someone else's change comes in. */
function Field({ firm, name, label, save, type = 'text', placeholder }: {
  firm: Sponsor; name: keyof Sponsor; label: string; save: Save; type?: string; placeholder?: string
}) {
  const value = String(firm[name] ?? '')
  return (
    <label className="block"><span className={fieldLabel}>{label}</span>
      <Input key={value} type={type} placeholder={placeholder} defaultValue={value} onBlur={(e) => { if (e.target.value !== value) save({ [name]: e.target.value }) }} /></label>
  )
}
function Area({ firm, name, label, save }: { firm: Sponsor; name: keyof Sponsor; label: string; save: Save }) {
  const value = String(firm[name] ?? '')
  return (
    <label className="block sm:col-span-2"><span className={fieldLabel}>{label}</span>
      <Textarea key={value} rows={4} defaultValue={value} onBlur={(e) => { if (e.target.value !== value) save({ [name]: e.target.value }) }} /></label>
  )
}

export function SponsorDetail({ firm: f, logs, tasks, me, people }: { firm: Sponsor; logs: SponsorLog[]; tasks: Task[]; me: Person; people: Person[] }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false)
  const [log, setLog] = useState(''), [allLogs, setAllLogs] = useState(false)

  async function run(call: ReturnType<typeof send>) {
    setBusy(true)
    const { error } = await call
    setBusy(false); setError(error)
    router.refresh()
    return !error
  }
  const save: Save = async (changes) => { await run(send('PATCH', '/api/sponsors', { sponsorId: f.id, ...changes })) }
  const stage = PIPELINE_STAGES.indexOf(f.status), next = NEXT_STAGE[f.status]
  const owner = people.find((p) => p.id === f.owner_id)
  const contactReason = newContactReason(f)
  const hasStepTask = tasks.some((t) => t.from_action && t.from_action === f.next_action && t.status !== 'completed')
  const canTaskOwner = !!owner && assignable(me, people, true).some((p) => p.id === owner.id)

  return (
    <div className="space-y-5">
      <Link href={`/sponsors?tab=${tabOf(f)}`} className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />All sponsors</Link>
      <ErrorNote>{error}</ErrorNote>

      {contactReason && (
        <Card className="flex flex-wrap items-center gap-3 border-warn p-4 text-sm text-ink">
          <p className="min-w-[220px] flex-1"><b className="text-warn">Find a new contact.</b> {contactReason} This clears when you change the contact under Details{f.chased_on && ', or when they reply'}.</p>
          {(f.new_contact_reason || f.chased_on || f.flag === 'newcontact') && <Button type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => save({ new_contact_reason: null, chased_on: null, ...(f.flag === 'newcontact' ? { flag: null } : {}) })}>Keep this contact</Button>}
        </Card>
      )}

      <Card className="space-y-5 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <FirmLogo key={f.logo_url} firm={f} size="h-12 w-12" />
          <Input key={f.name} aria-label="Firm name" defaultValue={f.name} className="h-12 min-w-[200px] flex-1 text-lg font-semibold"
            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== f.name) save({ name: v }) }} />
          <label><span className={fieldLabel}>Owner</span>
            <NativeSelect value={f.owner_id ?? ''} onChange={(e) => save({ owner_id: e.target.value })}>
              <option value="">Unassigned</option>
              {people.filter((p) => p.id === f.owner_id || (p.status === 'active' && canSeeSponsors(p))).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </NativeSelect></label>
          <label><span className={fieldLabel}>Chapter</span>
            <NativeSelect value={f.chapter} onChange={(e) => save({ chapter: e.target.value as Sponsor['chapter'] })}>{CHAPTERS.map((c) => <option key={c}>{c}</option>)}</NativeSelect></label>
          <label><span className={fieldLabel}>List</span>
            <NativeSelect value={f.list} onChange={(e) => save({ list: e.target.value as Sponsor['list'] })}>{LISTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></label>
        </div>

        <div>
          <span className={fieldLabel}>Stage</span>
          <div className={cn('flex flex-wrap gap-1.5', busy && 'pointer-events-none opacity-60')}>
            {STAGE_ORDER.map((key, i) => {
              const on = f.status === key, passed = !isClosed(f) && i < stage
              return (
                <button key={key} type="button" aria-pressed={on} onClick={() => { if (!on) save({ status: key }) }}
                  className={cn('inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                    on ? cn('border-current', STAGE_CONFIG[key].badge, STAGE_CONFIG[key].text) : passed ? 'border-transparent bg-page text-muted' : 'border-line-strong bg-white text-muted hover:border-brand')}>
                  {passed && <Check className="h-3 w-3" />}{STAGE_CONFIG[key].label}
                </button>
              )
            })}
          </div>
          {f.list !== 'existing' && <p className="mt-2 text-xs text-muted">{next
            ? `Finishing the task for this stage moves the firm to "${STAGE_CONFIG[next].label}" and gives the next person their task.`
            : f.status === 'sent_awaiting' ? 'A follow-up is set for 7 days after sending.' : 'Pick the next stage when things move.'}</p>}
        </div>
      </Card>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="space-y-3 p-5">
            <h2 className="text-base font-semibold text-ink">Next step</h2>
            <Field firm={f} name="next_action" label="What happens next" save={save} placeholder="e.g. Call to confirm package" />
            <div className="flex flex-wrap items-end gap-3">
              <Field firm={f} name="follow_up_date" label="Follow up on" type="date" save={save} />
              <label><span className={fieldLabel}>Flag</span><NativeSelect value={f.flag ?? ''} onChange={(e) => save({ flag: e.target.value })}><option value="">None</option>{FLAGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></label>
              {hasAction(f) && <Button type="button" disabled={busy} onClick={() => run(send('POST', '/api/sponsors/done', { sponsorId: f.id }))}><Check className="h-4 w-4" />Mark done</Button>}
              {f.next_action && canTaskOwner && !hasStepTask && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => run(send('POST', '/api/tasks', {
                  title: `${f.name}: ${f.next_action}`, due_date: f.follow_up_date ?? '', assignee_ids: [owner!.id], sponsor_id: f.id, from_action: f.next_action,
                }))}>Make this a task for {owner!.full_name}</Button>
              )}
            </div>
          </Card>
          {f.status === 'signed' && (
            <Card className="grid gap-4 p-5 sm:grid-cols-3">
              <h2 className="text-base font-semibold text-ink sm:col-span-3">Contract and payment</h2>
              {SIGNED_FIELDS.map(({ key, label, options }) => (
                <label key={key}><span className={fieldLabel}>{label}</span>
                  <NativeSelect aria-label={label} className="w-full" disabled={busy} value={f[key] ?? ''} onChange={(e) => save({ [key]: e.target.value })}>
                    <option value="">Not set</option>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </NativeSelect></label>
              ))}
            </Card>
          )}
          <Card className="space-y-4 p-5">
            <h2 className="text-base font-semibold text-ink">Tasks</h2>
            <TaskList tasks={tasks} me={me} people={people} by="none" hideSponsor empty="No tasks for this firm." />
            <TaskForm me={me} people={people} sponsorId={f.id} label="Add task" />
          </Card>
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <h2 className="text-base font-semibold text-ink sm:col-span-2">Details</h2>
            <Field firm={f} name="contact_name" label="Contact" save={save} />
            <Field firm={f} name="contact_email" label="Contact email" type="email" save={save} />
            <Area firm={f} name="contact_notes" label="Contact notes" save={save} />
            <label><span className={fieldLabel}>Category</span><NativeSelect className="w-full" value={f.category} onChange={(e) => save({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect></label>
            <label><span className={fieldLabel}>Priority</span><NativeSelect className="w-full" value={f.priority ?? ''} onChange={(e) => save({ priority: (e.target.value || '') as unknown as number })}><option value="">None</option>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}{n === 1 && ' (highest)'}</option>)}</NativeSelect></label>
            <Field firm={f} name="industry" label="Industry" save={save} />
            <Field firm={f} name="package" label="Package" save={save} />
            <Field firm={f} name="prospectus_file" label="Prospectus file or link" save={save} />
            <Field firm={f} name="date_sent" label="Date sent" type="date" save={save} />
            <Field firm={f} name="sent_by" label="Sent by" save={save} />
            <Field firm={f} name="prev_director" label="Previous director" save={save} />
            {f.chapter !== HOME_CHAPTER && <Field firm={f} name="chapter_director" label={`${f.chapter} sponsorship director`} save={save} />}
            <Field firm={f} name="chapters" label="Chapters covered" save={save} />
            <label><span className={fieldLabel}>Sponsors FMAA</span><NativeSelect className="w-full" value={f.sponsors_fmaa === null ? '' : String(f.sponsors_fmaa)}
              onChange={(e) => save({ sponsors_fmaa: e.target.value === '' ? null : e.target.value === 'true' })}><option value="">Unknown</option><option value="true">Yes</option><option value="false">No</option></NativeSelect></label>
            <Field firm={f} name="other_societies" label="Other societies they sponsor" save={save} />
            <Field firm={f} name="logo_url" label="Logo link" type="url" placeholder="https://…" save={save} />
            <Area firm={f} name="notes" label="Notes" save={save} />
          </Card>
        </div>

        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-ink">Activity</h2>
          <Textarea rows={3} aria-label="Log activity" placeholder="Log a call, email or meeting" value={log} onChange={(e) => setLog(e.target.value)} />
          <Button type="button" size="sm" disabled={!log.trim() || busy} onClick={async () => { if (await run(send('POST', '/api/sponsors/log', { sponsorId: f.id, body: log }))) setLog('') }}>Add to log</Button>
          {!logs.length && <p className="text-sm text-muted">No activity yet.</p>}
          <ul className="space-y-3">
            {(allLogs ? logs : logs.slice(0, 10)).map((l) => (
              <li key={l.id} className="border-l-2 border-line-strong pl-3 text-sm text-ink">
                <span className="block whitespace-pre-wrap break-words">{l.body}</span>
                <span className="text-xs text-muted">{l.author_label ?? personName(l.author_id, people)} · {fmtStamp(l.created_at)}</span>
              </li>
            ))}
          </ul>
          {logs.length > 10 && !allLogs && <button type="button" onClick={() => setAllLogs(true)} className="text-xs font-semibold text-link hover:underline">Show all {logs.length}</button>}
        </Card>
      </div>
      <div className="text-right"><ConfirmButton label="Delete firm" onConfirm={async () => {
        const { error } = await send('DELETE', '/api/sponsors', { sponsorId: f.id })
        if (error) setError(error); else { router.push('/sponsors'); router.refresh() }
      }} /></div>
    </div>
  )
}
