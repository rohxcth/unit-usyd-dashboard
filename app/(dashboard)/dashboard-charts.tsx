'use client'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const STATUS_COLORS = {
  'Open': '#49BDE2',
  'Done': '#004D6F',
}

const PORTFOLIO_COLORS: Record<string, string> = {
  Marketing: '#D1373A',
  Sponsorship: '#F0A000',
  Events: '#0073A6',
  Publications: '#0A7D50',
  Core: '#004D6F',
}

export function StatusChartCard({ statusData }: { statusData: { name: string; value: number }[] }) {
  const hasData = statusData.some((d) => d.value > 0)
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Task status</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex items-center justify-center h-40 text-sm text-muted">No tasks yet</div>
        ) : (
          <div className="flex items-center gap-4">
            <ResponsiveContainer width={130} height={130}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={38} outerRadius={60} paddingAngle={2} dataKey="value">
                  {statusData.map((entry) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name as keyof typeof STATUS_COLORS]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 flex-1">
              {statusData.map((d) => (
                <div key={d.name} className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[d.name as keyof typeof STATUS_COLORS] }} />
                  <span className="text-xs text-muted flex-1">{d.name}</span>
                  <span className="text-xs font-semibold text-ink">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function PortfolioChartCard({ portfolioData }: { portfolioData: { name: string; total: number; completed: number; remaining: number }[] }) {
  const hasData = portfolioData.some((d) => d.remaining > 0)
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Outstanding by portfolio</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex items-center justify-center h-40 text-sm text-muted">All tasks complete!</div>
        ) : (
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={portfolioData.filter((d) => d.remaining > 0)} barSize={20}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#405A68' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#405A68' }} axisLine={false} tickLine={false} allowDecimals={false} width={24} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #C3D2DB', color: '#0F2A38' }} cursor={{ fill: '#E9F0F4' }} />
              <Bar dataKey="remaining" name="Outstanding" radius={[4, 4, 0, 0]}>
                {portfolioData.filter((d) => d.remaining > 0).map((entry) => (
                  <Cell key={entry.name} fill={PORTFOLIO_COLORS[entry.name] ?? '#49BDE2'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
