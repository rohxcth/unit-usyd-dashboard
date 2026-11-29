'use client'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const STATUS_COLORS = {
  'Not Started': '#e2e8f0',
  'In Progress': '#93c5fd',
  'Completed': '#004D6F',
}

const PORTFOLIO_COLORS: Record<string, string> = {
  Marketing: '#f9a8d4',
  Sponsorship: '#fcd34d',
  Events: '#c4b5fd',
  Publications: '#6ee7b7',
  Core: '#93c5fd',
}

export function DashboardCharts({ statusData, portfolioData }: {
  statusData: { name: string; value: number }[]
  portfolioData: { name: string; total: number; completed: number }[]
}) {
  const hasStatusData = statusData.some((d) => d.value > 0)
  const hasPortfolioData = portfolioData.some((d) => d.total > 0)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Task status donut */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Task status breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {!hasStatusData ? (
            <div className="flex items-center justify-center h-48 text-sm text-[#4f6b7b]">No tasks yet</div>
          ) : (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width={160} height={160}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={72}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name as keyof typeof STATUS_COLORS]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2">
                {statusData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[d.name as keyof typeof STATUS_COLORS] }} />
                    <span className="text-xs text-[#4f6b7b]">{d.name}</span>
                    <span className="text-xs font-semibold text-[#0d1f2a] ml-auto pl-4">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tasks by portfolio */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Tasks by portfolio</CardTitle>
        </CardHeader>
        <CardContent>
          {!hasPortfolioData ? (
            <div className="flex items-center justify-center h-48 text-sm text-[#4f6b7b]">No tasks yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={portfolioData} barSize={18} barGap={4}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4f6b7b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#4f6b7b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                  cursor={{ fill: '#f8fafc' }}
                />
                <Bar dataKey="completed" name="Completed" stackId="a" radius={[0, 0, 0, 0]}>
                  {portfolioData.map((entry) => (
                    <Cell key={entry.name} fill={PORTFOLIO_COLORS[entry.name] ?? '#93c5fd'} />
                  ))}
                </Bar>
                <Bar dataKey="remaining" name="Remaining" stackId="a" radius={[4, 4, 0, 0]} fill="#e2e8f0" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
