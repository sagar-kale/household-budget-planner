import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pencil, Trash2, Plus, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAppSelector } from '@/hooks/useAppDispatch';
import api from '@/lib/api';
import { Budget, Category } from '@budget-planner/shared';
import { formatCurrency, getMonthName } from '@/lib/utils';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/settings')({ component: SettingsPage });

function SettingsPage() {
  const queryClient = useQueryClient();
  const { activeMonth, activeYear } = useAppSelector(s => s.ui);

  const { data: budgets = [], isLoading: budgetsLoading } = useQuery<Budget[]>({
    queryKey: ['budgets', activeMonth, activeYear],
    queryFn: () => api.get(`/api/budgets?month=${activeMonth}&year=${activeYear}`).then(r => r.data),
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => api.get('/api/categories').then(r => r.data),
  });

  const expenseCategories = categories.filter(c => c.type === 'EXPENSE');
  const budgetMap = new Map(budgets.map(b => [b.categoryId, b]));

  // Edit state: categoryId -> draft amount string
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState<Record<string, string>>({});

  const upsertMutation = useMutation({
    mutationFn: ({ categoryId, amount, budgetId }: { categoryId: string; amount: number; budgetId?: string }) => {
      if (budgetId) {
        return api.put(`/api/budgets/${budgetId}`, { amount }).then(r => r.data);
      }
      return api.post('/api/budgets', { categoryId, amount, month: activeMonth, year: activeYear }).then(r => r.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setEditing({});
      setAdding({});
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (budgetId: string) => api.delete(`/api/budgets/${budgetId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['budgets'] }),
  });

  const totalBudgeted = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + (b.spent ?? 0), 0);

  const handleSave = (categoryId: string, budgetId?: string, draftKey: 'editing' | 'adding' = 'editing') => {
    const val = draftKey === 'editing' ? editing[categoryId] : adding[categoryId];
    const amount = parseFloat(val ?? '');
    if (!isNaN(amount) && amount > 0) {
      upsertMutation.mutate({ categoryId, amount, budgetId });
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Budget Limits</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Set monthly spending limits for {getMonthName(activeMonth)} {activeYear}. Limits alert you when you're close to overspending.
        </p>
      </div>

      {/* Summary bar */}
      {budgets.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-6">
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Budgeted</p>
                <p className="text-xl font-bold mt-0.5">{formatCurrency(totalBudgeted)}</p>
              </div>
              <div className="flex-1">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Spent: {formatCurrency(totalSpent)}</span>
                  <span>{totalBudgeted > 0 ? Math.round((totalSpent / totalBudgeted) * 100) : 0}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className={cn(
                      "h-2 rounded-full transition-all",
                      totalSpent / totalBudgeted > 1 ? "bg-red-500" :
                      totalSpent / totalBudgeted > 0.8 ? "bg-yellow-500" : "bg-primary"
                    )}
                    style={{ width: `${Math.min((totalSpent / totalBudgeted) * 100, 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Remaining</p>
                <p className={cn(
                  "text-xl font-bold mt-0.5",
                  totalBudgeted - totalSpent < 0 ? "text-red-600" : "text-green-600"
                )}>
                  {formatCurrency(totalBudgeted - totalSpent)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Category budget rows */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Expense Categories</CardTitle>
          <CardDescription>Click the pencil to edit a limit, or set one for categories that don't have one yet.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {expenseCategories.map(cat => {
              const budget = budgetMap.get(cat.id);
              const isEditing = editing[cat.id] !== undefined;
              const isAdding = adding[cat.id] !== undefined;
              const pct = budget && budget.amount > 0 ? Math.min(((budget.spent ?? 0) / budget.amount) * 100, 100) : null;

              return (
                <div key={cat.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-muted/30 transition-colors">
                  {/* Icon + name */}
                  <div className="flex items-center gap-2.5 w-40 flex-shrink-0">
                    <div className="h-8 w-8 rounded-full flex items-center justify-center text-base flex-shrink-0"
                         style={{ backgroundColor: cat.color + '20' }}>
                      {cat.icon}
                    </div>
                    <span className="text-sm font-medium truncate">{cat.name}</span>
                  </div>

                  {/* Progress bar or "no limit" */}
                  <div className="flex-1">
                    {budget ? (
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted-foreground">
                            {formatCurrency(budget.spent ?? 0)} spent
                          </span>
                          <span className={cn(
                            "font-medium",
                            pct! >= 100 ? "text-red-600" : pct! >= 80 ? "text-yellow-600" : "text-muted-foreground"
                          )}>
                            {pct !== null ? `${Math.round(pct)}%` : ''}
                          </span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5">
                          <div
                            className={cn(
                              "h-1.5 rounded-full",
                              pct! >= 100 ? "bg-red-500" : pct! >= 80 ? "bg-yellow-500" : "bg-primary"
                            )}
                            style={{ width: `${pct ?? 0}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">No limit set</span>
                    )}
                  </div>

                  {/* Amount + actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isEditing ? (
                      <>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">£</span>
                          <Input
                            className="h-8 w-28 pl-6 text-sm"
                            type="number"
                            min="1"
                            step="10"
                            value={editing[cat.id]}
                            onChange={e => setEditing(prev => ({ ...prev, [cat.id]: e.target.value }))}
                            onKeyDown={e => {
                              if (e.key === 'Enter') handleSave(cat.id, budget?.id, 'editing');
                              if (e.key === 'Escape') setEditing(prev => { const n = { ...prev }; delete n[cat.id]; return n; });
                            }}
                            autoFocus
                          />
                        </div>
                        <Button size="icon" className="h-8 w-8" onClick={() => handleSave(cat.id, budget?.id, 'editing')}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(prev => { const n = { ...prev }; delete n[cat.id]; return n; })}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : isAdding ? (
                      <>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">£</span>
                          <Input
                            className="h-8 w-28 pl-6 text-sm"
                            type="number"
                            min="1"
                            step="10"
                            placeholder="0"
                            value={adding[cat.id]}
                            onChange={e => setAdding(prev => ({ ...prev, [cat.id]: e.target.value }))}
                            onKeyDown={e => {
                              if (e.key === 'Enter') handleSave(cat.id, undefined, 'adding');
                              if (e.key === 'Escape') setAdding(prev => { const n = { ...prev }; delete n[cat.id]; return n; });
                            }}
                            autoFocus
                          />
                        </div>
                        <Button size="icon" className="h-8 w-8" onClick={() => handleSave(cat.id, undefined, 'adding')}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setAdding(prev => { const n = { ...prev }; delete n[cat.id]; return n; })}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : budget ? (
                      <>
                        <span className="text-sm font-semibold w-20 text-right">{formatCurrency(budget.amount)}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground"
                          onClick={() => setEditing(prev => ({ ...prev, [cat.id]: String(budget.amount) }))}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => deleteMutation.mutate(budget.id)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 text-xs"
                        onClick={() => setAdding(prev => ({ ...prev, [cat.id]: '' }))}
                      >
                        <Plus className="h-3 w-3" />
                        Set limit
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Copy from previous month */}
      <Card className="border-dashed">
        <CardContent className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Copy limits from previous month</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Quickly set the same limits as {getMonthName(activeMonth === 1 ? 12 : activeMonth - 1)} {activeMonth === 1 ? activeYear - 1 : activeYear}
            </p>
          </div>
          <CopyFromPrevMonth activeMonth={activeMonth} activeYear={activeYear} />
        </CardContent>
      </Card>
    </div>
  );
}

function CopyFromPrevMonth({ activeMonth, activeYear }: { activeMonth: number; activeYear: number }) {
  const queryClient = useQueryClient();
  const prevMonth = activeMonth === 1 ? 12 : activeMonth - 1;
  const prevYear = activeMonth === 1 ? activeYear - 1 : activeYear;

  const { data: prevBudgets = [] } = useQuery<Budget[]>({
    queryKey: ['budgets', prevMonth, prevYear],
    queryFn: () => api.get(`/api/budgets?month=${prevMonth}&year=${prevYear}`).then(r => r.data),
  });

  const copyMutation = useMutation({
    mutationFn: () => Promise.all(
      prevBudgets.map(b =>
        api.post('/api/budgets', {
          categoryId: b.categoryId,
          amount: b.amount,
          month: activeMonth,
          year: activeYear,
        })
      )
    ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['budgets'] }),
  });

  if (prevBudgets.length === 0) return <span className="text-xs text-muted-foreground">No previous limits found</span>;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => copyMutation.mutate()}
      disabled={copyMutation.isPending}
    >
      {copyMutation.isPending ? 'Copying...' : `Copy ${prevBudgets.length} limits`}
    </Button>
  );
}
