'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Search, Check, X, UserCog, Shield } from 'lucide-react'
import { getInitials, getRoleLabel, getPortfolioLabel } from '@/lib/utils'
import { ROLE_LABELS, PORTFOLIO_LABELS, CORE_ROLES, DIRECTOR_ROLES, ROLE_PORTFOLIO_MAP } from '@/types'
import type { Profile, ApprovalRequest, UserRole, Portfolio } from '@/types'

const ALL_ROLES = Object.entries(ROLE_LABELS) as [UserRole, string][]
const ALL_PORTFOLIOS = Object.entries(PORTFOLIO_LABELS) as [Portfolio, string][]

export function PeopleClient({ members, pendingRequests, currentProfile, isCore }: {
  members: Profile[]
  pendingRequests: (ApprovalRequest & { profile: Profile })[]
  currentProfile: Profile
  isCore: boolean
}) {
  const supabase = createClient()
  const [people, setPeople] = useState<Profile[]>(members)
  const [pending, setPending] = useState(pendingRequests)
  const [search, setSearch] = useState('')
  const [editingPerson, setEditingPerson] = useState<Profile | null>(null)
  const [editForm, setEditForm] = useState({ role: '', portfolio: '' })
  const [saving, setSaving] = useState(false)
  const [tab] = useState<'members'>('members')

  const filtered = people.filter((p) =>
    !search ||
    (p.full_name ?? '').toLowerCase().includes(search.toLowerCase()) ||
    p.email.toLowerCase().includes(search.toLowerCase()) ||
    getRoleLabel(p.role).toLowerCase().includes(search.toLowerCase())
  )

  // Group by role tier
  const core = filtered.filter((p) => CORE_ROLES.includes(p.role!))
  const directors = filtered.filter((p) => DIRECTOR_ROLES.includes(p.role!))
  const subcom = filtered.filter((p) => p.role === 'subcommittee')
  const unassigned = filtered.filter((p) => !p.role)

  async function approveRequest(requestId: string, userId: string, approve: boolean) {
    await fetch('/api/people/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, userId, approve, reviewerId: currentProfile.id }),
    })
    setPending((prev) => prev.filter((r) => r.id !== requestId))
    if (approve) {
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
      if (data) setPeople((prev) => [...prev, data as Profile])
    }
  }

  async function savePersonEdit() {
    if (!editingPerson) return
    setSaving(true)
    const portfolio = ROLE_PORTFOLIO_MAP[editForm.role as UserRole] ?? (editForm.portfolio as Portfolio) ?? null
    const res = await fetch('/api/people', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: editingPerson.id, role: editForm.role, portfolio }),
    })
    if (res.ok) {
      setPeople((prev) => prev.map((p) => p.id === editingPerson.id
        ? { ...p, role: editForm.role as UserRole, portfolio }
        : p
      ))
    }
    setEditingPerson(null)
    setSaving(false)
  }

  async function deactivatePerson(person: Profile) {
    if (!confirm(`Remove ${person.full_name} from the portal? They will lose access.`)) return
    const res = await fetch('/api/people', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: person.id, status: 'inactive' }),
    })
    if (res.ok) {
      setPeople((prev) => prev.filter((p) => p.id !== person.id))
    }
  }

  function openEdit(person: Profile) {
    setEditingPerson(person)
    setEditForm({ role: person.role ?? '', portfolio: person.portfolio ?? '' })
  }

  const needsPortfolio = (role: string) =>
    !CORE_ROLES.includes(role as UserRole) && role !== 'subcommittee' && role !== ''

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">People</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{people.length} active members</p>
        </div>
      </div>


      {tab === 'members' && (
        <>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input placeholder="Search members..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>

          <div className="space-y-6">
            {core.length > 0 && (
              <MemberGroup title="Core Team" icon={<Shield className="h-4 w-4" />} members={core} isCore={isCore} onEdit={openEdit} onDeactivate={deactivatePerson} currentId={currentProfile.id} />
            )}
            {directors.length > 0 && (
              <MemberGroup title="Directors" icon={<UserCog className="h-4 w-4" />} members={directors} isCore={isCore} onEdit={openEdit} onDeactivate={deactivatePerson} currentId={currentProfile.id} />
            )}
            {subcom.length > 0 && (
              <MemberGroup title="Subcommittee" members={subcom} isCore={isCore} onEdit={openEdit} onDeactivate={deactivatePerson} currentId={currentProfile.id} />
            )}
            {unassigned.length > 0 && (
              <MemberGroup title="Unassigned" members={unassigned} isCore={isCore} onEdit={openEdit} onDeactivate={deactivatePerson} currentId={currentProfile.id} />
            )}
          </div>
        </>
      )}


      {/* Edit person dialog */}
      {editingPerson && (
        <Dialog open={!!editingPerson} onOpenChange={() => setEditingPerson(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Edit {editingPerson.full_name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Role</label>
                <Select value={editForm.role} onValueChange={(v) => setEditForm((p) => ({ ...p, role: v, portfolio: ROLE_PORTFOLIO_MAP[v as UserRole] ?? '' }))}>
                  <SelectTrigger><SelectValue placeholder="Select role..." /></SelectTrigger>
                  <SelectContent>
                    {ALL_ROLES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {needsPortfolio(editForm.role) && !ROLE_PORTFOLIO_MAP[editForm.role as UserRole] && (
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Portfolio</label>
                  <Select value={editForm.portfolio} onValueChange={(v) => setEditForm((p) => ({ ...p, portfolio: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select portfolio..." /></SelectTrigger>
                    <SelectContent>
                      {ALL_PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingPerson(null)}>Cancel</Button>
              <Button onClick={savePersonEdit} disabled={saving || !editForm.role}>
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function MemberGroup({ title, icon, members, isCore, onEdit, onDeactivate, currentId }: {
  title: string; icon?: React.ReactNode; members: Profile[]
  isCore: boolean; onEdit: (p: Profile) => void; onDeactivate: (p: Profile) => void; currentId: string
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        {icon && <span className="text-[#718EBF]">{icon}</span>}
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{title}</h2>
        <span className="text-xs text-slate-300">{members.length}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {members.map((m) => (
          <Card key={m.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Avatar>
                  <AvatarImage src={m.avatar_url ?? undefined} />
                  <AvatarFallback>{getInitials(m.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-[#343C6A] text-sm truncate">{m.full_name}</span>
                    {m.id === currentId && <span className="text-xs bg-[#E8EDFF] text-[#1814F3] px-1.5 py-0.5 rounded-full font-medium">You</span>}
                  </div>
                  <div className="text-xs text-[#718EBF] truncate">{m.email}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className="text-xs bg-[#F5F7FA] text-[#718EBF] px-2 py-0.5 rounded-full font-medium">{getRoleLabel(m.role)}</span>
                    {m.portfolio && <span className="text-xs bg-[#E8EDFF] text-[#1814F3] px-2 py-0.5 rounded-full font-medium">{getPortfolioLabel(m.portfolio)}</span>}
                  </div>
                </div>
              </div>
              {isCore && m.id !== currentId && (
                <div className="flex gap-2 mt-3 pt-3 border-t border-slate-50">
                  <Button size="sm" variant="ghost" className="text-xs flex-1 h-7" onClick={() => onEdit(m)}>Edit role</Button>
                  <Button size="sm" variant="ghost" className="text-xs text-red-500 hover:text-red-600 hover:bg-red-50 h-7" onClick={() => onDeactivate(m)}>Remove</Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
