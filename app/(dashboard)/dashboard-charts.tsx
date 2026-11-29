'use client'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const STATUS_COLORS = {
  'Not Started': '#E6EFF5',
  'In Progress': '#FFBB38',
  'Completed': '#16DBAA',
}

const PORTFOLIO_COLORS: Record<string, string> = {
  Marketing: '#FF4B4A',
  Sponsorship: '#FFBB38',
  Events: '#1814F3',
  Publications: '#16DBAA',
  Core: '#718EBF',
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
          <div className="flex items-center justify-center h-40 text-sm text-[#718EBF]">No tasks yet</div>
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
                  <span className="text-xs text-[#718EBF] flex-1">{d.name}</span>
                  <span className="text-xs font-semibold text-[#343C6A]">{d.value}</span>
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
  const hasData = portfolioData.some((d) => d.total > 0)
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Tasks by portfolio</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex items-center justify-center h-40 text-sm text-[#718EBF]">No tasks yet</div>
        ) : (
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={portfolioData} barSize={16} barGap={4}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#718EBF' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#718EBF' }} axisLine={false} tickLine={false} allowDecimals={false} width={24} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E6EFF5', color: '#343C6A' }} cursor={{ fill: '#F5F7FA' }} />
              <Bar dataKey="completed" name="Completed" stackId="a" radius={[0, 0, 0, 0]}>
                {portfolioData.map((entry) => (
                  <Cell key={entry.name} fill={PORTFOLIO_COLORS[entry.name] ?? '#93c5fd'} />
                ))}
              </Bar>
              <Bar dataKey="remaining" name="Remaining" stackId="a" radius={[4, 4, 0, 0]} fill="#E6EFF5" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
