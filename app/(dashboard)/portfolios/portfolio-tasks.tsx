'use client'
import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Segmented } from '@/components/ui/native'
import { TaskForm } from '@/components/tasks/task-form'
import { TaskList } from '@/components/tasks/task-list'
import { cn, getRoleLabel } from '@/lib/utils'
import { STATUSES, TEAM_NAME, UNIT, UNITS, groupMembers, isOverdue, isPresident, taskPeople, unitPeople, type Person, type UnitId } from '@/lib/org'
import type { Portfolio, Task } from '@/types'

export function PortfolioTasks({ unit, team: initialTeam, tasks, me, people }: {
  unit?: UnitId; team?: Portfolio; tasks: Task[]; me: Person; people: Person[]
}) {
  const [person, setPerson] = useState<string | null>(null)
  const [team, setTeam] = useState<string>(initialTeam ?? 'all')
  const [show, setShow] = useState<'open' | 'done'>('open')
  const units = unit ? [UNIT[unit]] : UNITS
  const split = unit && UNIT[unit].teams.length > 1 ? UNIT[unit].teams : null

  const inTeam = (t: Task) => !split || team === 'all' || groupMembers(`${unit}:team:${team}`, people).some((p) => taskPeople(t, people).includes(p.id))
  const pool = tasks.filter(inTeam)
  const list = pool.filter((t) => (show === 'done') === (t.status === 'completed') && (!person || taskPeople(t, people).includes(person)))
  const late = pool.filter(isOverdue).length

  const card = (p: Person) => {
    const open = tasks.filter((t) => t.status !== 'completed' && taskPeople(t, people).includes(p.id)), od = open.filter(isOverdue).length
    return (
      <button key={p.id} type="button" aria-pressed={person === p.id} onClick={() => setPerson(person === p.id ? null : p.id)}
        className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left', person === p.id ? 'bg-[#E8F4FB] ring-1 ring-[#0070A2]' : 'hover:bg-[#F5F7FA]')}>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[#343C6A]">{p.full_name}</span><span className="block text-xs text-[#5B76A6]">{getRoleLabel(p.role)}</span></span>
        <span className="text-xs text-[#5B76A6]"><b className="text-[#343C6A]">{open.length}</b> open{od > 0 && <b className="text-[#C42B2A]"> · {od} late</b>}</span>
      </button>
    )
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="mb-3 text-base font-semibold text-[#343C6A]">Who&apos;s on what</h2>
        <div className={cn('grid gap-4', !unit && 'md:grid-cols-2 xl:grid-cols-3')}>
          {!unit && <section><h3 className="mb-1 text-xs font-semibold text-[#5B76A6]">President</h3>{people.filter((p) => p.status === 'active' && isPresident(p)).map(card)}</section>}
          {units.map((u) => {
            const { leads, team: rest } = unitPeople(u.id, people)
            return (
              <section key={u.id}>
                <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold text-[#5B76A6]"><span className="h-2 w-2 rounded-full" style={{ background: u.color }} />{u.name}</h3>
                {leads.length ? leads.map(card) : <p className="px-2.5 text-sm text-[#718EBF]">{u.officer ? 'No one yet' : 'No VP yet'}</p>}
                {u.teams.length > 1 ? u.teams.map((t) => (
                  <div key={t} className="mt-2 border-l-2 border-[#E2EBF4] pl-2"><p className="px-2.5 text-xs text-[#5B76A6]">{TEAM_NAME[t]}</p>{rest.filter((p) => p.portfolio === t).map(card)}</div>
                )) : rest.length > 0 && <div className="mt-1 border-l-2 border-[#E2EBF4] pl-2">{rest.map(card)}</div>}
              </section>
            )
          })}
        </div>
      </Card>

      <TaskForm me={me} people={people} />
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-base font-semibold text-[#343C6A]">{person ? `Tasks for ${people.find((p) => p.id === person)?.full_name}` : unit ? `${UNIT[unit].name} tasks` : 'All tasks'}
            {person && <button type="button" onClick={() => setPerson(null)} className="ml-2 text-xs font-semibold text-[#0070A2] hover:underline">Show everyone</button>}</h2>
          {split && <Segmented label="Team" value={team} onChange={setTeam} options={[['all', 'All'], ...split.map((t) => [t, TEAM_NAME[t]!] as [string, string])]} />}
          <Segmented label="Show" value={show} onChange={setShow} options={[['open', 'Open'], ['done', 'Closed']]} />
        </div>
        <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5B76A6]">
          {STATUSES.map(([s, l]) => <span key={s}>{l} <b className="text-[#343C6A]">{pool.filter((t) => t.status === s).length}</b></span>)}
          {late > 0 && <span className="text-[#C42B2A]">Overdue <b>{late}</b></span>}
        </p>
        <TaskList tasks={list} me={me} people={people} empty={show === 'done' ? 'Nothing closed yet.' : 'No open tasks.'} />
      </Card>
    </div>
  )
}
