import { Transaction } from '@budget-planner/shared';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface TransactionListProps {
  transactions: Transaction[];
}

export function TransactionList({ transactions }: TransactionListProps) {
  if (transactions.length === 0) {
    return <p className="text-center text-muted-foreground py-8">No transactions found.</p>;
  }

  return (
    <div className="space-y-2">
      {transactions.map((t) => (
        <div key={t.id} className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
          <div className="flex items-center gap-3">
            <span className="text-xl">{t.category?.icon || '💳'}</span>
            <div>
              <p className="font-medium text-sm">{t.description}</p>
              <p className="text-xs text-muted-foreground">{t.category?.name} · {formatDate(t.date)}</p>
            </div>
          </div>
          <div className="text-right">
            <p className={`font-semibold ${t.type === 'INCOME' ? 'text-green-600' : 'text-foreground'}`}>
              {t.type === 'INCOME' ? '+' : '-'}{formatCurrency(t.amount)}
            </p>
            <Badge variant={t.type === 'INCOME' ? 'success' : 'secondary'} className="text-xs">
              {t.type}
            </Badge>
          </div>
        </div>
      ))}
    </div>
  );
}
