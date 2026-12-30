import { redirect } from 'next/navigation'
import { loadSession, loadTasks } from '@/lib/session'
import { isPresident, visibleUnits } from '@/lib/org'
import { PortfolioTasks } from './portfolio-tasks'

export default async function PortfoliosPage() {
  const session = await loadSession()
  if (!isPresident(session.me)) redirect(visibleUnits(session.me)[0] ? `/portfolios/${visibleUnits(session.me)[0]}` : '/')
  return <PortfolioTasks tasks={await loadTasks(session)} me={session.me} people={session.people} />
}
