'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Plus, Trash2, Save } from 'lucide-react'
import { getInitials, getRoleLabel, getPortfolioLabel, PORTFOLIO_COLORS } from '@/lib/utils'
import { PORTFOLIO_LABELS, BUCKET_LABELS, type Portfolio, type TemplateBucket } from '@/types'
import type { Profile, EventTemplateTask } from '@/types'
import { BUCKET_OFFSETS } from '@/types'
import { NEEDS } from '@/lib/events'
import { NativeSelect } from '@/components/ui/native'

const PORTFOLIOS = Object.entries(PORTFOLIO_LABELS) as [Portfolio, string][]
const BUCKETS = Object.entries(BUCKET_LABELS) as [TemplateBucket, string][]

export function SettingsClient({ profile, templateTasks, canManageTemplate }: {
  profile: Profile; templateTasks: EventTemplateTask[]; canManageTemplate: boolean
}) {
  const supabase = createClient()
  const [templates, setTemplates] = useState<EventTemplateTask[]>(templateTasks)
  const [showAddTemplate, setShowAddTemplate] = useState(false)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [newTask, setNewTask] = useState({ bucket: '', portfolio: '', action_item: '', action_details: '', offset_days: '', needs: '' })

  const grouped = BUCKETS.reduce((acc, [bucket]) => {
    acc[bucket] = templates.filter((t) => t.bucket === bucket)
    return acc
  }, {} as Record<TemplateBucket, EventTemplateTask[]>)

  async function addTemplateTask(e: React.FormEvent) {
    e.preventDefault()
    setSavingTemplate(true)
    const { data } = await supabase.from('event_template_tasks').insert({
      bucket: newTask.bucket,
      portfolio: newTask.portfolio,
      action_item: newTask.action_item,
      action_details: newTask.action_details || null,
      offset_days: parseInt(newTask.offset_days) || 0,
      needs: newTask.needs ? [newTask.needs] : [],
      due_rule: newTask.bucket === 'semester_week2' ? 'semester' : 'event',
      // After the last task in the same section.
      order_index: Math.max(0, ...templates.filter((t) => t.bucket === newTask.bucket).map((t) => t.order_index)),
    }).select().single()
    if (data) {
      setTemplates((prev) => [...prev, data as EventTemplateTask])
      setNewTask({ bucket: '', portfolio: '', action_item: '', action_details: '', offset_days: '', needs: '' })
      setShowAddTemplate(false)
    }
    setSavingTemplate(false)
  }

  async function deleteTemplateTask(id: string) {
    if (!confirm('Remove this template task?')) return
    await supabase.from('event_template_tasks').delete().eq('id', id)
    setTemplates((prev) => prev.filter((t) => t.id !== id))
  }

  return (
    <div className="space-y-8 max-w-3xl">
      {/* Profile card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your profile</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 p-4 bg-page rounded-xl">
            <Avatar className="h-14 w-14">
              <AvatarImage src={profile.avatar_url ?? undefined} />
              <AvatarFallback className="text-lg">{getInitials(profile.full_name)}</AvatarFallback>
            </Avatar>
            <div>
              <div className="font-semibold text-ink text-lg">{profile.full_name ?? 'No name'}</div>
              <div className="text-sm text-muted">{profile.email}</div>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs bg-tint text-link px-2 py-0.5 rounded-full font-medium">
                  {getRoleLabel(profile.role)}
                </span>
                {profile.portfolio && (
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PORTFOLIO_COLORS[profile.portfolio].bg} ${PORTFOLIO_COLORS[profile.portfolio].text}`}>
                    {getPortfolioLabel(profile.portfolio)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-muted mt-3">
            Profile information is synced from your Google account. To change your name or photo, update your Google account.
            Role and portfolio changes must be made by a core team member via the People page.
          </p>
        </CardContent>
      </Card>

      {/* Event template manager */}
      {canManageTemplate && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Event task template</CardTitle>
              <Button size="sm" onClick={() => setShowAddTemplate(!showAddTemplate)} className="gap-2">
                <Plus className="h-3.5 w-3.5" /> Add task
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-muted mb-4">
              Based on the 2027 UNIT Event Tracker. New events with a tracker get these tasks, with deadlines worked out from the event date. Changes here don&apos;t affect events that already exist.
            </p>

            {showAddTemplate && (
              <form onSubmit={addTemplateTask} className="mb-6 p-4 bg-tint rounded-xl space-y-3">
                <div className="font-semibold text-sm text-ink">Add template task</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted mb-1 block">Time bucket *</label>
                    <Select value={newTask.bucket} onValueChange={(v) => setNewTask((p) => ({ ...p, bucket: v, offset_days: v === 'semester_week2' ? '0' : String(BUCKET_OFFSETS[v as TemplateBucket]) }))}>
                      <SelectTrigger className="bg-white"><SelectValue placeholder="When..." /></SelectTrigger>
                      <SelectContent>
                        {BUCKETS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-muted mb-1 block">Portfolio *</label>
                    <Select value={newTask.portfolio} onValueChange={(v) => setNewTask((p) => ({ ...p, portfolio: v }))}>
                      <SelectTrigger className="bg-white"><SelectValue placeholder="Portfolio..." /></SelectTrigger>
                      <SelectContent>
                        {PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted mb-1 block">Task name *</label>
                  <Input className="bg-white" placeholder="e.g. Send event confirmation email" value={newTask.action_item} onChange={(e) => setNewTask((p) => ({ ...p, action_item: e.target.value }))} required />
                </div>
                <div>
                  <label className="text-xs text-muted mb-1 block">Details</label>
                  <Textarea className="bg-white" placeholder="Action details..." value={newTask.action_details} onChange={(e) => setNewTask((p) => ({ ...p, action_details: e.target.value }))} rows={2} />
                </div>
                <div>
                  <label className="text-xs text-muted mb-1 block">Days offset from event (negative = before)</label>
                  <Input className="bg-white" type="number" placeholder="e.g. -7 for 1 week before" value={newTask.offset_days} onChange={(e) => setNewTask((p) => ({ ...p, offset_days: e.target.value }))} />
                </div>
                <label className="block"><span className="text-xs text-muted mb-1 block">Applies to</span>
                  <NativeSelect value={newTask.needs} onChange={(e) => setNewTask((p) => ({ ...p, needs: e.target.value }))}>{NEEDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></label>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={savingTemplate || !newTask.bucket || !newTask.portfolio || !newTask.action_item}>
                    {savingTemplate ? 'Saving...' : 'Add task'}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setShowAddTemplate(false)}>Cancel</Button>
                </div>
              </form>
            )}

            <div className="space-y-6">
              {BUCKETS.map(([bucket, label]) => {
                const tasks = grouped[bucket] ?? []
                if (tasks.length === 0) return null
                return (
                  <div key={bucket}>
                    <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">{label}</h3>
                    <div className="space-y-2">
                      {tasks.map((task) => {
                        const portColors = PORTFOLIO_COLORS[task.portfolio as Portfolio]
                        return (
                          <div key={task.id} className="flex items-start gap-3 p-3 rounded-xl border border-line bg-white hover:border-line-strong transition-colors">
                            <span className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${portColors.dot}`} />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-ink">{task.action_item}</div>
                              {task.action_details && <div className="text-xs text-muted mt-0.5 line-clamp-2">{task.action_details}</div>}
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`text-xs px-1.5 py-0.5 rounded-full ${portColors.bg} ${portColors.text}`}>
                                  {PORTFOLIO_LABELS[task.portfolio]}
                                </span>
                                <span className="text-xs text-muted">{task.due_rule === 'semester' ? 'Semester start' : task.due_rule === 'rego' ? 'Rego close date' : `${task.offset_days > 0 ? '+' : ''}${task.offset_days} days`}</span>
                                {task.needs.length > 0 && <span className="text-xs text-muted">Only if {task.needs.map((n) => ({ screened: 'screened', unscreened: 'not screened', room: 'room booking', catering: 'catering', payment: 'paid', no_payment: 'not paid', sponsors: 'sponsors attending' })[n]).join(' and ')}</span>}
                              </div>
                            </div>
                            <button
                              onClick={() => deleteTemplateTask(task.id)}
                              className="text-muted hover:text-bad transition-colors p-1 flex-shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
