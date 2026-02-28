import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TrendPoint } from '@budget-planner/shared';
import { formatCurrency, getMonthName } from '@/lib/utils';

interface TrendLineChartProps {
  data: TrendPoint[];
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border rounded-lg shadow-lg px-3 py-2 text-sm space-y-1">
      <p className="font-semibold text-xs text-muted-foreground">{label}</p>
      {payload.map(p => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-muted-foreground">{p.name}</span>
          </span>
          <span className="font-semibold tabular-nums">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function TrendLineChart({ data }: TrendLineChartProps) {
  const formatted = data.map(d => ({
    ...d,
    label: data.length > 12
      ? `${getMonthName(d.month).slice(0, 3)} ${String(d.year).slice(2)}`
      : `${getMonthName(d.month).slice(0, 3)} ${d.year}`,
  }));

  const max = Math.max(...data.flatMap(d => [d.income, d.expenses]));
  const tickFormatter = max >= 10000
    ? (v: number) => `£${(v / 1000).toFixed(0)}k`
    : (v: number) => `£${v.toFixed(0)}`;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tickFormatter={tickFormatter}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
        />
        <Line type="monotone" dataKey="income" stroke="#22c55e" strokeWidth={2} name="Income" dot={data.length <= 6} activeDot={{ r: 4 }} />
        <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2} name="Expenses" dot={data.length <= 6} activeDot={{ r: 4 }} />
        <Line type="monotone" dataKey="savings" stroke="#3b82f6" strokeWidth={2} name="Savings" dot={data.length <= 6} activeDot={{ r: 4 }} strokeDasharray="4 2" />
      </LineChart>
    </ResponsiveContainer>
  );
}
