import { useState, useEffect } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useAppSelector } from '@/hooks/useAppDispatch';
import api from '@/lib/api';
import { Transaction } from '@budget-planner/shared';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/transactions')({ component: TransactionsPage });

function TransactionsPage() {
  const { activeMonth, activeYear } = useAppSelector(s => s.ui);
  const { activeAccountId, accounts } = useAppSelector(s => s.account);

  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [activeAccountId, activeMonth, activeYear]);

  const params = new URLSearchParams({
    month: String(activeMonth),
    year: String(activeYear),
    page: String(page),
    pageSize: '25',
    ...(activeAccountId ? { accountId: activeAccountId } : {}),
  });

  const { data, isLoading } = useQuery<{ data: Transaction[]; total: number; page: number; pageSize: number }>({
    queryKey: ['transactions', activeAccountId, activeMonth, activeYear, page],
    queryFn: () => api.get(`/api/transactions?${params}`).then(r => r.data),
  });

  const transactions = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 25);

  const activeAccount = accounts.find(a => a.id === activeAccountId);

  const rangeStart = total === 0 ? 0 : (page - 1) * 25 + 1;
  const rangeEnd = Math.min(page * 25, total);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          {activeAccount && (
            <span className="inline-flex items-center gap-1.5 mt-1 text-sm font-medium" style={{ color: activeAccount.color }}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeAccount.color }} />
              {activeAccount.name}
            </span>
          )}
          {!activeAccount && <p className="text-sm text-muted-foreground mt-0.5">All accounts</p>}
        </div>
        <span className="text-sm text-muted-foreground">{total} transactions</span>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Loading...</p>
      ) : transactions.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg">No transactions</p>
          <p className="text-sm mt-1">Import a bank statement to get started</p>
        </div>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <div className="divide-y">
            {transactions.map(t => {
              const acct = accounts.find(a => a.id === t.accountId);
              return (
                <div key={t.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/40 transition-colors bg-card">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 rounded-full flex items-center justify-center text-base flex-shrink-0"
                      style={{ backgroundColor: (t.category?.color ?? '#6366f1') + '20' }}
                    >
                      {t.category?.icon ?? '💳'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.description}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">{t.category?.name}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">{formatDate(t.date)}</span>
                        {acct && !activeAccountId && (
                          <>
                            <span className="text-xs text-muted-foreground">·</span>
                            <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: acct.color }}>
                              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: acct.color }} />
                              {acct.name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className={cn(
                    'text-sm font-semibold flex-shrink-0 ml-4',
                    t.type === 'INCOME' ? 'text-green-600' : 'text-foreground'
                  )}>
                    {t.type === 'INCOME' ? '+' : '−'}{formatCurrency(t.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <span className="text-sm text-muted-foreground">
          {total === 0 ? 'No transactions' : `Showing ${rangeStart}–${rangeEnd} of ${total} transactions`}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => p - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => p + 1)}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
