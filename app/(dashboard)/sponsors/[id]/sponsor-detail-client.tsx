'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ArrowLeft, Pencil, Trash2, AlertCircle, AlertTriangle } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import type { Profile } from '@/types'
import { format, isPast, parseISO } from 'date-fns'
import Link from 'next/link'
import {
  type Sponsor, type SponsorStatus,
  STAGE_CONFIG, CATEGORIES, getFirmColor, getFirmInitials, isOverdue,
} from '../sponsors-client'

const PIPELINE_STAGES: SponsorStatus[] = [
  'first_draft', 'review_draft', 'find_contact', 'send_out',
  'sent_awaiting', 'reviewing', 'in_discussion',
]

export function SponsorDetailClient({ sponsor: initialSponsor, members }: {
  sponsor: Sponsor
  members: Profile[]
  currentProfile: Profile
}) {
  const router = useRouter()
  const [sponsor, setSponsor] = useState<Sponsor>(initialSponsor)
  const [showEdit, setShowEdit] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [editForm, setEditForm] = useState({
    name: sponsor.name,
    category: sponsor.category,
    status: sponsor.status,
    owner_id: sponsor.owner_id ?? '',
    contact_name: sponsor.contact_name ?? '',
    contact_notes: sponsor.contact_notes ?? '',
    follow_up_date: sponsor.follow_up_date ?? '',
    notes: sponsor.notes ?? '',
  })

  const overdue = isOverdue(sponsor)
  const colorClass = getFirmColor(sponsor.name)
  const initials = getFirmInitials(sponsor.name)
  const cfg = STAGE_CONFIG[sponsor.status]
  const pipelineIndex = PIPELINE_STAGES.indexOf(sponsor.status)

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/sponsors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsorId: sponsor.id,
        name: editForm.name,
        category: editForm.category,
        status: editForm.status,
        owner_id: editForm.owner_id || null,
        contact_name: editForm.contact_name || null,
        contact_notes: editForm.contact_notes || null,
        follow_up_date: editForm.follow_up_date || null,
        notes: editForm.notes || null,
      }),
    })
    if (res.ok) {
      const member = members.find((m) => m.id === editForm.owner_id)
      const owner = member
        ? { id: member.id, full_name: member.full_name ?? '', avatar_url: member.avatar_url }
        : null
      setSponsor((prev) => ({
        ...prev,
        name: editForm.name,
        category: editForm.category,
        status: editForm.status,
        owner_id: editForm.owner_id || null,
        contact_name: editForm.contact_name || null,
        contact_notes: editForm.contact_notes || null,
        follow_up_date: editForm.follow_up_date || null,
        notes: editForm.notes || null,
        owner,
      }))
      setShowEdit(false)
      router.refresh()
    }
    setSaving(false)
  }

  async function deleteSponsor() {
    setDeleting(true)
    const res = await fetch('/api/sponsors', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId: sponsor.id }),
    })
    if (res.ok) {
      router.push('/sponsors')
      router.refresh()
    } else {
      setDeleting(false)
    }
  }

  async function updateStage(status: SponsorStatus) {
    const res = await fetch('/api/sponsors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId: sponsor.id, status }),
    })
    if (res.ok) {
      setSponsor((prev) => ({ ...prev, status }))
      setEditForm((prev) => ({ ...prev, status }))
      router.refresh()
    }
  }

  return (
    <div className="space-y-6">
      <Link href="/sponsors" className="inline-flex items-center gap-2 text-sm text-[#718EBF] hover:text-[#343C6A] transition-colors">
        <ArrowLeft className="h-4 w-4" /> All sponsors
      </Link>

      {/* Header */}
      <div className="bg-gradient-to-br from-[#4D7EF7] to-[#93B5FC] rounded-2xl p-6 text-white">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-white/20 flex items-center justify-center text-xl font-bold flex-shrink-0">
              {initials}
            </div>
            <div>
              <h1 className="text-2xl font-bold mb-1">{sponsor.name}</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-blue-100">{sponsor.category}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.badge} ${cfg.text}`}>{cfg.label}</span>
                {overdue && (
                  <span className="flex items-center gap-1 text-xs bg-[#FF4B4A]/80 px-2 py-0.5 rounded-full">
                    <AlertCircle className="h-3 w-3" /> Follow-up overdue
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setShowEdit(true)}
              variant="secondary"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30 gap-2"
            >
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button
              onClick={() => setShowDeleteConfirm(true)}
              variant="secondary"
              className="bg-white/10 border-white/20 text-white/80 hover:bg-red-500/80 hover:border-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Pipeline stepper */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-semibold text-[#343C6A] mb-4">Pipeline progress</h3>
          <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
            {PIPELINE_STAGES.map((stage, i) => {
              const isActive = sponsor.status === stage
              const isDone = pipelineIndex > i && pipelineIndex !== -1
              const stageCfg = STAGE_CONFIG[stage]
              return (
                <button
                  key={stage}
                  onClick={() => updateStage(stage)}
                  className={cn(
                    'flex-1 min-w-[80px] text-center px-2 py-2.5 rounded-lg text-xs font-medium transition-all border',
                    isActive
                      ? 'bg-[#1814F3] text-white border-[#1814F3]'
                      : isDone
                        ? 'bg-[#DCF5F1] text-[#16DBAA] border-[#DCF5F1]'
                        : 'bg-[#F5F7FA] text-slate-400 border-transparent hover:bg-[#E8EDFF] hover:text-[#1814F3]'
                  )}
                >
                  {stageCfg.label}
                </button>
              )
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex gap-2">
            <button
              onClick={() => updateStage('signed')}
              className={cn(
                'text-xs px-3 py-1.5 rounded-full font-medium border transition-colors',
                sponsor.status === 'signed'
                  ? 'bg-[#DCF5F1] text-[#16DBAA] border-[#DCF5F1]'
                  : 'border-slate-200 text-slate-400 hover:bg-[#DCF5F1] hover:text-[#16DBAA] hover:border-[#DCF5F1]'
              )}
            >
              ✓ Signed
            </button>
            <button
              onClick={() => updateStage('declined')}
              className={cn(
                'text-xs px-3 py-1.5 rounded-full font-medium border transition-colors',
                sponsor.status === 'declined'
                  ? 'bg-[#FFE0EB] text-[#FF4B4A] border-[#FFE0EB]'
                  : 'border-slate-200 text-slate-400 hover:bg-[#FFE0EB] hover:text-[#FF4B4A] hover:border-[#FFE0EB]'
              )}
            >
              ✗ Declined
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Info cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Contact */}
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-[#343C6A] mb-3">Contact</h3>
            {sponsor.contact_name ? (
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#343C6A]">{sponsor.contact_name}</p>
                {sponsor.contact_notes && <p className="text-sm text-[#718EBF]">{sponsor.contact_notes}</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-300">No contact added — click Edit to add</p>
            )}
          </CardContent>
        </Card>

        {/* Owner + Follow-up */}
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-[#343C6A] mb-3">Owner & follow-up</h3>
            <div className="space-y-3">
              {sponsor.owner ? (
                <div className="flex items-center gap-2">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={sponsor.owner.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs bg-[#E8EDFF] text-[#1814F3]">{getInitials(sponsor.owner.full_name)}</AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-[#343C6A]">{sponsor.owner.full_name}</span>
                </div>
              ) : (
                <p className="text-sm text-slate-300">No owner assigned</p>
              )}
              {sponsor.follow_up_date ? (
                <div className={cn('flex items-center gap-2', overdue && 'text-[#FF4B4A]')}>
                  {overdue && <AlertCircle className="h-4 w-4 flex-shrink-0" />}
                  <span className="text-sm font-medium">
                    Follow-up: {format(parseISO(sponsor.follow_up_date), 'dd MMM yyyy')}
                    {overdue && ' (overdue)'}
                  </span>
                </div>
              ) : (
                <p className="text-sm text-slate-300">No follow-up date set</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        {sponsor.notes && (
          <Card className="md:col-span-2">
            <CardContent className="p-5">
              <h3 className="text-sm font-semibold text-[#343C6A] mb-2">Notes</h3>
              <p className="text-sm text-[#718EBF] whitespace-pre-wrap">{sponsor.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Edit dialog */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit {sponsor.name}</DialogTitle></DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm name *</label>
              <Input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Category</label>
                <Select value={editForm.category} onValueChange={(v) => setEditForm((p) => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Stage</label>
                <Select value={editForm.status} onValueChange={(v) => setEditForm((p) => ({ ...p, status: v as SponsorStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STAGE_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Owner</label>
              <Select value={editForm.owner_id || '__none__'} onValueChange={(v) => setEditForm((p) => ({ ...p, owner_id: v === '__none__' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Assign owner..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No owner</SelectItem>
                  {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact name</label>
                <Input placeholder="Jane Smith" value={editForm.contact_name} onChange={(e) => setEditForm((p) => ({ ...p, contact_name: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Follow-up date</label>
                <Input type="date" value={editForm.follow_up_date} onChange={(e) => setEditForm((p) => ({ ...p, follow_up_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact notes</label>
              <Input placeholder="LinkedIn, email, phone, etc." value={editForm.contact_notes} onChange={(e) => setEditForm((p) => ({ ...p, contact_notes: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !editForm.name}>{saving ? 'Saving...' : 'Save changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="h-10 w-10 rounded-full bg-[#FFE0EB] flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-5 w-5 text-[#FF4B4A]" />
              </div>
              <DialogTitle>Delete sponsor?</DialogTitle>
            </div>
          </DialogHeader>
          <p className="text-sm text-[#718EBF]">
            This will permanently delete <strong className="text-[#343C6A]">{sponsor.name}</strong>. This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
            <Button disabled={deleting} onClick={deleteSponsor} className="bg-[#FF4B4A] hover:bg-red-600 text-white">
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
