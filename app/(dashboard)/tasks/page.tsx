import { loadMyEventTasks, loadSession, loadTasks } from '@/lib/session'
import { TasksClient } from './tasks-client'

export default async function TasksPage() {
  const session = await loadSession()
  const [tasks, eventTasks] = await Promise.all([loadTasks(session), loadMyEventTasks(session)])
  return <TasksClient tasks={[...tasks, ...eventTasks]} me={session.me} people={session.people} />
}
