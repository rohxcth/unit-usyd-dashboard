'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ConfirmButton, ErrorNote, NativeSelect, fieldLabel } from '@/components/ui/native'
import { getInitials, getPortfolioLabel, getRoleLabel } from '@/lib/utils'
import { send } from '@/lib/api'
import { canSeeSponsors, type Person } from '@/lib/org'
import { CORE_ROLES, DIRECTOR_ROLES, PORTFOLIO_LABELS, ROLE_LABELS, ROLE_PORTFOLIO_MAP, type Profile, type UserRole } from '@/types'

const ROLES = Object.entries(ROLE_LABELS) as [UserRole, string][]

export function PeopleClient({ members, pending, meId, canManage }: { members: Profile[]; pending: Profile[]; meId: string; canManage: boolean }) {
  const [search, setSearch] = useState('')
  const q = search.toLowerCase()
  const shown = members.filter((p) => !q || [p.full_name, p.email, getRoleLabel(p.role, p.email)].some((v) => v?.toLowerCase().includes(q)))
  const groups: [string, Profile[]][] = [
    ['Core team', shown.filter((p) => p.role && CORE_ROLES.includes(p.role))],
    ['Directors', shown.filter((p) => p.role && DIRECTOR_ROLES.includes(p.role))],
    ['Subcommittee', shown.filter((p) => p.role === 'subcommittee')],
    ['No role yet', shown.filter((p) => !p.role)],
  ]
  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#343C6A]">Waiting for your approval ({pending.length})</h2>
          <ul className="divide-y divide-[#EEF3F8]">{pending.map((p) => <PendingRow key={p.id} person={p} />)}</ul>
        </Card>
      )}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input placeholder="Search members" aria-label="Search members" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title}>
          <h2 className="mb-3 text-sm font-semibold text-[#343C6A]">{title} <span className="font-normal text-[#5B76A6]">{list.length}</span></h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">{list.map((m) => <MemberCard key={m.id} m={m} isMe={m.id === meId} canManage={canManage} />)}</div>
        </section>
      ))}
      {!shown.length && <p className="text-sm text-[#5B76A6]">No members match.</p>}
    </div>
  )
}

function PendingRow({ person: p }: { person: Profile }) {
  const router = useRouter()
  const [role, setRole] = useState<string>(p.requested_role ?? ''), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  async function decide(approve: boolean) {
    setBusy(true)
    const { error } = await send('POST', '/api/people/approve', { userId: p.id, approve, role })
    setBusy(false); setError(error); router.refresh()
  }
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-[180px] flex-1 text-sm font-semibold text-[#343C6A]">{p.full_name ?? p.email}
          <span className="block text-xs font-normal text-[#5B76A6]">{p.email} · {p.requested_role ? `asked for ${ROLE_LABELS[p.requested_role]}` : 'no role picked yet'}</span></span>
        <NativeSelect aria-label={`Role for ${p.full_name ?? p.email}`} value={role} onChange={(e) => setRole(e.target.value)}><option value="">Choose role</option>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect>
        <Button size="sm" disabled={busy || !role} onClick={() => decide(true)}>Approve</Button>
        <ConfirmButton label="Reject" onConfirm={() => decide(false)} />
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  )
}

function MemberCard({ m, isMe, canManage }: { m: Profile; isMe: boolean; canManage: boolean }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ role: m.role ?? '', portfolio: m.portfolio ?? '', sponsors: !!m.extra_access?.includes('sponsorship') })
  const fixed = ROLE_PORTFOLIO_MAP[form.role as UserRole]
  const byRole = canSeeSponsors({ ...m, role: form.role as UserRole, portfolio: fixed ?? form.portfolio, extra_access: [] } as Person)

  async function patch(changes: Record<string, unknown>) {
    setBusy(true)
    const { error } = await send('PATCH', '/api/people', { profileId: m.id, ...changes })
    setBusy(false); setError(error)
    if (!error) { setEditing(false); router.refresh() }
  }
  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-start gap-3">
        <Avatar><AvatarImage src={m.avatar_url ?? undefined} /><AvatarFallback>{getInitials(m.full_name)}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#343C6A]">{m.full_name}{isMe && <span className="ml-1.5 text-xs font-medium text-[#0070A2]">You</span>}</p>
          <p className="truncate text-xs text-[#5B76A6]">{m.email}</p>
          <p className="mt-1.5 flex flex-wrap gap-1 text-xs font-medium">
            <span className="rounded-full bg-[#F5F7FA] px-2 py-0.5 text-[#5B76A6]">{getRoleLabel(m.role, m.email)}</span>
            {m.portfolio && <span className="rounded-full bg-[#E8F4FB] px-2 py-0.5 text-[#0070A2]">{getPortfolioLabel(m.portfolio)}</span>}
            {m.extra_access?.includes('sponsorship') && <span className="rounded-full bg-[#FFF5D9] px-2 py-0.5 text-[#9A6700]">Sponsor access</span>}
          </p>
        </div>
      </div>
      {canManage && !isMe && !editing && (
        <div className="flex gap-2 border-t border-[#EEF3F8] pt-2">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit role and access</Button>
          <ConfirmButton label="Remove" className="ml-auto" onConfirm={() => patch({ status: 'inactive' })} />
        </div>
      )}
      {editing && (
        <div className="space-y-3 border-t border-[#EEF3F8] pt-3">
          <label className="block"><span className={fieldLabel}>Role</span><NativeSelect className="w-full" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}><option value="" disabled>Choose role</option>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>
          {form.role === 'subcommittee' && <label className="block"><span className={fieldLabel}>Portfolio</span><NativeSelect className="w-full" value={form.portfolio} onChange={(e) => setForm({ ...form, portfolio: e.target.value as typeof form.portfolio })}><option value="">None</option>{Object.entries(PORTFOLIO_LABELS).filter(([v]) => v !== 'core').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>}
          {!byRole && <label className="flex items-center gap-2 text-sm text-[#343C6A]"><input type="checkbox" checked={form.sponsors} onChange={(e) => setForm({ ...form, sponsors: e.target.checked })} />Can see and edit sponsors</label>}
          <div className="flex gap-2">
            <Button size="sm" disabled={busy || !form.role} onClick={() => patch({ role: form.role, portfolio: fixed ?? form.portfolio, extra_access: form.sponsors && !byRole ? ['sponsorship'] : [] })}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
    </Card>
  )
}
