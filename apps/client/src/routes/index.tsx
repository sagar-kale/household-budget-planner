import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  TrendingUp, TrendingDown, PiggyBank, Upload,
  ArrowUpRight, ArrowDownRight, ReceiptText, ChevronRight
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SpendingPieChart } from '@/components/charts/SpendingPieChart';
import { TrendLineChart } from '@/components/charts/TrendLineChart';
import { useAppSelector } from '@/hooks/useAppDispatch';
import api from '@/lib/api';
import { MonthlySummary, Transaction, Budget, PaginatedResponse, TrendPoint } from '@budget-planner/shared';
import { formatCurrency, formatDate, getMonthName } from '@/lib/utils';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/')({ component: DashboardPage });

const TREND_RANGES = [
  { label: '3M', months: 3 },
  { label: '6M', months: 6 },
  { label: '12M', months: 12 },
];

function DashboardPage() {
  const { activeMonth, activeYear } = useAppSelector(s => s.ui);
  const { activeAccountId, accounts } = useAppSelector(s => s.account);
  const activeAccount = accounts.find(a => a.id === activeAccountId);
  const [trendMonths, setTrendMonths] = useState(6);

  const { data: summary, isLoading: summaryLoading } = useQuery<MonthlySummary>({
    queryKey: ['analytics', 'summary', activeMonth, activeYear, activeAccountId],
    queryFn: () => {
      const params = new URLSearchParams({ month: String(activeMonth), year: String(activeYear) });
      if (activeAccountId) params.append('accountId', activeAccountId);
      return api.get(`/api/analytics/summary?${params}`).then(r => r.data);
    },
  });

  const { data: txPage } = useQuery<PaginatedResponse<Transaction>>({
    queryKey: ['transactions', activeMonth, activeYear, activeAccountId],
    queryFn: () => {
      const params = new URLSearchParams({ month: String(activeMonth), year: String(activeYear), pageSize: '500' });
      if (activeAccountId) params.append('accountId', activeAccountId);
      return api.get(`/api/transactions?${params}`).then(r => r.data);
    },
  });
  const transactions = txPage?.data ?? [];
  const transactionsTotal = txPage?.total ?? 0;

  const { data: budgets = [] } = useQuery<Budget[]>({
    queryKey: ['budgets', activeMonth, activeYear],
    queryFn: () => api.get(`/api/budgets?month=${activeMonth}&year=${activeYear}`).then(r => r.data),
  });

  const { data: trends = [] } = useQuery<TrendPoint[]>({
    queryKey: ['analytics', 'trends', trendMonths, activeAccountId],
    queryFn: () => {
      const params = new URLSearchParams({ months: String(trendMonths) });
      if (activeAccountId) params.append('accountId', activeAccountId);
      return api.get(`/api/analytics/trends?${params}`).then(r => r.data);
    },
  });

  // Lightweight check: any transactions at all across ALL months?
  const { data: allTimeTotal = 0 } = useQuery<number>({
    queryKey: ['transactions-all-time-total'],
    queryFn: () => api.get('/api/transactions?pageSize=1').then(r => r.data.total),
  });

  const hasData = transactions.length > 0;
  const hasEverImported = allTimeTotal > 0;
  const savingsRate = summary?.savingsRate ?? 0;
  const recent = transactions.slice(0, 5);

  // Top spending categories (all expense, sorted by amount)
  const totalSpend = (summary?.byCategory ?? []).reduce((s, c) => s + c.total, 0);
  const topCategories = (summary?.byCategory ?? [])
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  // Budget alerts: over 80% spent
  const budgetAlerts = budgets.filter(b => b.amount > 0 && (b.spent / b.amount) > 0.8);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {getMonthName(activeMonth)} {activeYear}
          </h1>
          {activeAccount && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium ml-3" style={{ color: activeAccount.color }}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeAccount.color }} />
              {activeAccount.name}
            </span>
          )}
          <p className="text-sm text-muted-foreground mt-0.5">Financial overview</p>
        </div>
        <Link to="/import">
          <Button className="gap-2">
            <Upload className="h-4 w-4" />
            Import Statement
          </Button>
        </Link>
      </div>

      {/* Empty state */}
      {!hasData && !summaryLoading && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-4">
            {hasEverImported ? (
              <>
                <div className="text-5xl">📅</div>
                <div>
                  <p className="font-semibold text-lg">No transactions in {getMonthName(activeMonth)} {activeYear}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Use the ← → arrows in the header to navigate to a month with data
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="text-5xl">📄</div>
                <div>
                  <p className="font-semibold text-lg">No transactions yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Import your Starling Bank statement to get started
                  </p>
                </div>
                <Link to="/import">
                  <Button className="gap-2 mt-2">
                    <Upload className="h-4 w-4" />
                    Import Bank Statement
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      {hasData && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Income */}
            <Card className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Income</p>
                    <p className="text-2xl font-bold mt-1 text-green-600">
                      {formatCurrency(summary?.totalIncome ?? 0)}
                    </p>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-3">
                  <ArrowUpRight className="h-3 w-3 text-green-500" />
                  <span className="text-xs text-muted-foreground">
                    {transactions.filter(t => t.type === 'INCOME').length} payments in
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Expenses */}
            <Card className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Spent</p>
                    <p className="text-2xl font-bold mt-1 text-red-600">
                      {formatCurrency(summary?.totalExpenses ?? 0)}
                    </p>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                    <TrendingDown className="h-4 w-4 text-red-600" />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-3">
                  <ArrowDownRight className="h-3 w-3 text-red-500" />
                  <span className="text-xs text-muted-foreground">
                    {transactions.filter(t => t.type === 'EXPENSE' && !t.category?.isSavings).length} payments out
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Savings */}
            <Card className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Saved</p>
                    <p className={cn(
                      "text-2xl font-bold mt-1",
                      (summary?.netSavings ?? 0) >= 0 ? "text-blue-600" : "text-red-600"
                    )}>
                      {formatCurrency(summary?.netSavings ?? 0)}
                    </p>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <PiggyBank className="h-4 w-4 text-blue-600" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Savings rate</span>
                    <span className={savingsRate >= 20 ? "text-green-600 font-medium" : savingsRate >= 10 ? "text-yellow-600 font-medium" : "text-red-600 font-medium"}>
                      {savingsRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5">
                    <div
                      className={cn("h-1.5 rounded-full", savingsRate >= 20 ? "bg-green-500" : savingsRate >= 10 ? "bg-yellow-500" : "bg-red-500")}
                      style={{ width: `${Math.min(savingsRate, 100)}%` }}
                    />
                  </div>
                  {(summary?.savingsTransfers ?? 0) > 0 && (
                    <p className="text-xs text-muted-foreground mt-1.5">
                      🏦 {formatCurrency(summary!.savingsTransfers)} to savings
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Transactions */}
            <Card className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Transactions</p>
                    <p className="text-2xl font-bold mt-1">{transactionsTotal}</p>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                    <ReceiptText className="h-4 w-4 text-purple-600" />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-3">
                  <span className="text-xs text-muted-foreground">
                    This month
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Budget alerts */}
          {budgetAlerts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {budgetAlerts.map(b => {
                const pct = Math.round((b.spent / b.amount) * 100);
                return (
                  <div key={b.id} className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border",
                    pct >= 100 ? "bg-red-50 border-red-200 text-red-700" : "bg-yellow-50 border-yellow-200 text-yellow-700"
                  )}>
                    <span>{b.category?.icon}</span>
                    <span>{b.category?.name}: {pct}% of budget</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Charts + Recent */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Spending breakdown pie */}
            {(summary?.byCategory?.length ?? 0) > 0 && (
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">Spending Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <SpendingPieChart data={summary!.byCategory} />
                </CardContent>
              </Card>
            )}

            {/* Top categories */}
            <Card className={cn((summary?.byCategory?.length ?? 0) > 0 ? "lg:col-span-3" : "lg:col-span-5")}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Top Spending</CardTitle>
                  <Link to="/analytics">
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                      Analytics <ChevronRight className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {topCategories.map(cat => {
                  const budget = budgets.find(b => b.categoryId === cat.categoryId);
                  const budgetPct = budget ? Math.min((cat.total / budget.amount) * 100, 100) : null;
                  const ofTotalPct = totalSpend > 0 ? (cat.total / totalSpend) * 100 : 0;
                  const barPct = budgetPct ?? ofTotalPct;
                  const barColor = budgetPct !== null
                    ? (budgetPct >= 100 ? '#ef4444' : budgetPct >= 80 ? '#f59e0b' : cat.categoryColor)
                    : cat.categoryColor;
                  return (
                    <div key={cat.categoryId} className="group">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="h-7 w-7 rounded-full flex items-center justify-center text-sm flex-shrink-0"
                             style={{ backgroundColor: cat.categoryColor + '20' }}>
                          {cat.categoryIcon ?? '💳'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium truncate">{cat.categoryName}</span>
                            <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                              {budget && (
                                <span className="text-xs text-muted-foreground">of {formatCurrency(budget.amount)}</span>
                              )}
                              <span className="font-semibold tabular-nums">{formatCurrency(cat.total)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 bg-muted rounded-full h-1.5">
                              <div
                                className="h-1.5 rounded-full transition-all"
                                style={{ width: `${barPct}%`, backgroundColor: barColor }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground w-8 text-right tabular-nums flex-shrink-0">
                              {budgetPct !== null ? `${Math.round(budgetPct)}%` : `${ofTotalPct.toFixed(0)}%`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {topCategories.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">No spending data</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent transactions */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Recent Transactions</CardTitle>
                <Link to="/transactions">
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                    View all <ChevronRight className="h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {recent.map(t => (
                  <div key={t.id} className="flex items-center justify-between px-6 py-3 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full flex items-center justify-center text-base flex-shrink-0"
                           style={{ backgroundColor: t.category?.color + '20' }}>
                        {t.category?.icon ?? '💳'}
                      </div>
                      <div>
                        <p className="text-sm font-medium leading-tight">{t.description}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {t.category?.name} · {formatDate(t.date)}
                        </p>
                      </div>
                    </div>
                    <span className={cn(
                      "text-sm font-semibold",
                      t.type === 'INCOME' ? "text-green-600" : "text-foreground"
                    )}>
                      {t.type === 'INCOME' ? '+' : '-'}{formatCurrency(t.amount)}
                    </span>
                  </div>
                ))}
                {recent.length === 0 && (
                  <p className="text-center text-muted-foreground py-8 text-sm">No transactions this month</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Spending trend — always visible when trends data exists */}
          {trends.some(t => t.income > 0 || t.expenses > 0) && (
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
                <TrendLineChart data={trends} />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
