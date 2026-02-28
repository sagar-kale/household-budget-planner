import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SpendingPieChart } from '@/components/charts/SpendingPieChart';
import { TrendLineChart } from '@/components/charts/TrendLineChart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppSelector } from '@/hooks/useAppDispatch';
import api from '@/lib/api';
import { MonthlySummary, TrendPoint } from '@budget-planner/shared';
import { formatCurrency, getMonthName } from '@/lib/utils';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/analytics')({ component: AnalyticsPage });

const TREND_RANGES = [
  { label: '3M', months: 3 },
  { label: '6M', months: 6 },
  { label: '12M', months: 12 },
];

function AnalyticsPage() {
  const { activeMonth, activeYear } = useAppSelector(s => s.ui);
  const { activeAccountId } = useAppSelector(s => s.account);

  const [viewMode, setViewMode] = useState<'month' | 'year'>('month');
  const [trendMonths, setTrendMonths] = useState(6);
  const [viewYear, setViewYear] = useState(activeYear);

  // Month summary
  const { data: monthlySummary } = useQuery<MonthlySummary>({
    queryKey: ['analytics', 'summary', activeMonth, activeYear, activeAccountId],
    queryFn: () => {
      const params = new URLSearchParams({ month: String(activeMonth), year: String(activeYear) });
      if (activeAccountId) params.append('accountId', activeAccountId);
      return api.get(`/api/analytics/summary?${params}`).then(r => r.data);
    },
    enabled: viewMode === 'month',
  });

  // Annual summary — uses its own viewYear, independent of the header's activeYear
  const { data: annualSummary, isLoading: annualLoading } = useQuery<{
    year: number; totalIncome: number; totalExpenses: number; netSavings: number; savingsRate: number;
    byCategory: MonthlySummary['byCategory'];
    monthly: { month: number; year: number; income: number; expenses: number; savings: number }[];
  }>({
    queryKey: ['analytics', 'annual', viewYear, activeAccountId],
    queryFn: () => {
      const params = new URLSearchParams({ year: String(viewYear) });
      if (activeAccountId) params.append('accountId', activeAccountId);
      return api.get(`/api/analytics/annual?${params}`).then(r => r.data);
    },
    enabled: viewMode === 'year',
  });

  // Trends (for trend chart)
  const { data: trends = [] } = useQuery<TrendPoint[]>({
    queryKey: ['analytics', 'trends', trendMonths, activeAccountId],
    queryFn: () => {
      const params = new URLSearchParams({ months: String(trendMonths) });
      if (activeAccountId) params.append('accountId', activeAccountId);
      return api.get(`/api/analytics/trends?${params}`).then(r => r.data);
    },
  });

  const summary = viewMode === 'month' ? monthlySummary : (annualSummary as unknown as MonthlySummary | undefined);
  const isLoading = viewMode === 'year' && annualLoading;

  // For year view, build per-month breakdown as trend data
  const yearMonthlyTrends: TrendPoint[] = viewMode === 'year' && annualSummary
    ? annualSummary.monthly.map(m => ({ month: m.month, year: m.year, income: m.income ?? 0, expenses: m.expenses ?? 0, savings: m.savings ?? 0 }))
    : [];

  const title = viewMode === 'month'
    ? `${getMonthName(activeMonth)} ${activeYear}`
    : `Year ${viewYear}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          {viewMode === 'month' ? (
            <p className="text-sm text-muted-foreground mt-0.5">{title}</p>
          ) : (
            <div className="flex items-center gap-1 mt-1">
              <button
                onClick={() => setViewYear(y => y - 1)}
                className="h-6 w-6 flex items-center justify-center rounded hover:bg-muted transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-sm font-semibold w-12 text-center">{viewYear}</span>
              <button
                onClick={() => setViewYear(y => y + 1)}
                disabled={viewYear >= new Date().getFullYear()}
                className="h-6 w-6 flex items-center justify-center rounded hover:bg-muted transition-colors disabled:opacity-30"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
        {/* Month / Year toggle */}
        <div className="flex rounded-lg border overflow-hidden text-sm">
          {(['month', 'year'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={cn(
                'px-4 py-1.5 font-medium transition-colors',
                viewMode === mode ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              )}
            >
              {mode === 'month' ? 'Month' : 'Year'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm animate-pulse">Loading annual data…</p>
      ) : (
        <>
          {/* KPI strip */}
          {summary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Income', value: summary.totalIncome, color: 'text-green-600' },
                { label: 'Expenses', value: summary.totalExpenses, color: 'text-red-600' },
                { label: 'Saved', value: summary.netSavings, color: summary.netSavings >= 0 ? 'text-blue-600' : 'text-red-600' },
                { label: 'Savings Rate', value: null, rate: summary.savingsRate },
              ].map(kpi => (
                <Card key={kpi.label}>
                  <CardContent className="p-4 text-center">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">{kpi.label}</p>
                    <p className={cn('text-xl font-bold mt-0.5', kpi.color)}>
                      {kpi.value !== null && kpi.value !== undefined
                        ? formatCurrency(kpi.value)
                        : `${kpi.rate?.toFixed(1)}%`}
                    </p>
                    {kpi.label === 'Saved' && (summary.savingsTransfers ?? 0) > 0 && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        🏦 {formatCurrency(summary.savingsTransfers!)} to savings
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Year view: monthly breakdown chart */}
          {viewMode === 'year' && yearMonthlyTrends.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Monthly Breakdown — {activeYear}</CardTitle>
              </CardHeader>
              <CardContent>
                <TrendLineChart data={yearMonthlyTrends} />
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Spending by category */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Spending by Category</CardTitle>
              </CardHeader>
              <CardContent>
                {(summary?.byCategory?.length ?? 0) > 0 ? (
                  <SpendingPieChart data={summary!.byCategory} />
                ) : (
                  <p className="text-center text-muted-foreground py-8 text-sm">No expense data</p>
                )}
              </CardContent>
            </Card>

            {/* Multi-month trend */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Spending Trend</CardTitle>
                  <div className="flex gap-1">
                    {TREND_RANGES.map(r => (
                      <button
                        key={r.months}
                        onClick={() => setTrendMonths(r.months)}
                        className={cn(
                          'px-2.5 py-1 text-xs rounded font-medium transition-colors',
                          trendMonths === r.months
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted'
                        )}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {trends.length > 0 ? (
                  <TrendLineChart data={trends} />
                ) : (
                  <p className="text-center text-muted-foreground py-8 text-sm">No trend data</p>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
