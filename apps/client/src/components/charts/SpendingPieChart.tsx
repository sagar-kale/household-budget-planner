import { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Sector } from 'recharts';
import { CategorySummary } from '@budget-planner/shared';
import { formatCurrency } from '@/lib/utils';

interface SpendingPieChartProps {
  data: CategorySummary[];
}

// Group slices under 2% into an "Other" bucket to avoid tiny slivers
function buildChartData(data: CategorySummary[]) {
  const total = data.reduce((s, d) => s + d.total, 0);
  const main: CategorySummary[] = [];
  let otherTotal = 0;

  for (const d of data) {
    if (total > 0 && d.total / total < 0.02) {
      otherTotal += d.total;
    } else {
      main.push(d);
    }
  }

  if (otherTotal > 0) {
    main.push({
      categoryId: '__other__',
      categoryName: 'Other',
      categoryColor: '#94a3b8',
      total: otherTotal,
      budgeted: 0,
      percentOfBudget: 0,
    });
  }

  return { slices: main.sort((a, b) => b.total - a.total), total };
}

// Custom active shape with a slightly enlarged sector
function ActiveShape(props: Record<string, unknown>) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props as {
    cx: number; cy: number; innerRadius: number; outerRadius: number;
    startAngle: number; endAngle: number; fill: string;
  };
  return (
    <Sector
      cx={cx} cy={cy}
      innerRadius={innerRadius - 2}
      outerRadius={(outerRadius as number) + 8}
      startAngle={startAngle} endAngle={endAngle}
      fill={fill}
    />
  );
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number; payload: CategorySummary & { pct: number } }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-popover border rounded-lg shadow-lg px-3 py-2 text-sm">
      <p className="font-semibold">{d.name}</p>
      <p className="text-muted-foreground">{formatCurrency(d.value)} · {d.payload.pct.toFixed(1)}%</p>
    </div>
  );
}

export function SpendingPieChart({ data }: SpendingPieChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const { slices, total } = buildChartData(data);

  const active = activeIndex !== null ? slices[activeIndex] : null;

  return (
    <div className="space-y-3">
      {/* Donut chart */}
      <div className="relative">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={slices.map(s => ({ ...s, pct: total > 0 ? (s.total / total) * 100 : 0 }))}
              dataKey="total"
              nameKey="categoryName"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={90}
              activeIndex={activeIndex ?? undefined}
              activeShape={ActiveShape}
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {slices.map((entry, index) => (
                <Cell key={index} fill={entry.categoryColor} stroke="transparent" />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        {/* Centre label */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            {active ? (
              <>
                <p className="text-xs text-muted-foreground leading-tight truncate max-w-[80px]">{active.categoryName}</p>
                <p className="text-sm font-bold leading-tight">{formatCurrency(active.total)}</p>
                <p className="text-xs text-muted-foreground">{total > 0 ? ((active.total / total) * 100).toFixed(1) : 0}%</p>
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground leading-tight">Total</p>
                <p className="text-sm font-bold leading-tight">{formatCurrency(total)}</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Legend list — outside chart, no overlap possible */}
      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {slices.map((s, i) => {
          const pct = total > 0 ? (s.total / total) * 100 : 0;
          return (
            <div
              key={s.categoryId}
              className="flex items-center gap-2 text-xs cursor-default rounded px-1 py-0.5 transition-colors hover:bg-muted/50"
              onMouseEnter={() => setActiveIndex(i)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.categoryColor }} />
              <span className="flex-1 truncate text-muted-foreground">{s.categoryName}</span>
              <span className="font-medium tabular-nums">{formatCurrency(s.total)}</span>
              <span className="text-muted-foreground w-9 text-right tabular-nums">{pct.toFixed(1)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
