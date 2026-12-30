'use client'
import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, Segmented } from '@/components/ui/native'
import { TaskForm } from '@/components/tasks/task-form'
import { TaskList } from '@/components/tasks/task-list'
import { UNITS, taskInUnit, taskPeople, type Person, type UnitId } from '@/lib/org'
import type { Task } from '@/types'

export function TasksClient({ tasks, me, people }: { tasks: Task[]; me: Person; people: Person[] }) {
  const [whose, setWhose] = useState<'mine' | 'all'>('mine')
  const [show, setShow] = useState<'open' | 'done'>('open')
  const [search, setSearch] = useState(''), [unit, setUnit] = useState('')

  const mine = useMemo(() => tasks.filter((t) => taskPeople(t, people).includes(me.id)), [tasks, people, me.id])
  const pool = whose === 'mine' ? mine : tasks
  const list = pool.filter((t) => (show === 'done') === (t.status === 'completed')
    && (!unit || taskInUnit(t, unit as UnitId, people))
    && (!search || `${t.title} ${t.notes ?? ''} ${t.sponsor?.name ?? ''}`.toLowerCase().includes(search.toLowerCase())))

  return (
    <div className="space-y-5">
      <TaskForm me={me} people={people} />
      <div className="flex flex-wrap items-center gap-3">
        {tasks.length > mine.length && <Segmented label="Whose tasks" value={whose} onChange={setWhose} options={[['mine', 'My tasks'], ['all', 'All I can see']]} />}
        <Segmented label="Show" value={show} onChange={setShow} options={[['open', 'To do'], ['done', 'Done']]} />
        <div className="relative min-w-[180px] max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search tasks" aria-label="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label="Portfolio" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">All portfolios</option>
          {UNITS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </NativeSelect>
      </div>
      <Card className="p-5">
        <TaskList tasks={list} me={me} people={people}
          empty={search || unit ? 'No tasks match.' : show === 'done' ? 'Nothing completed yet.' : "You're all clear. Nothing to do right now."} />
      </Card>
    </div>
  )
}
