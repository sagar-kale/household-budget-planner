import { useState, useEffect } from 'react';
import { ExtractedTransaction } from '@budget-planner/shared';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const PAGE_SIZE = 25;

interface ReviewTableProps {
  transactions: ExtractedTransaction[];
}

export function ReviewTable({ transactions }: ReviewTableProps) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [transactions]);

  const totalPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, transactions.length);
  const pageRows = transactions.slice(start, end);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="pb-3 font-medium">Date</th>
              <th className="pb-3 font-medium">Description</th>
              <th className="pb-3 font-medium">Amount</th>
              <th className="pb-3 font-medium">Type</th>
              <th className="pb-3 font-medium">Category</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {pageRows.map((t, i) => (
              <tr key={start + i} className="py-2">
                <td className="py-3">{formatDate(t.date)}</td>
                <td className="py-3 max-w-xs truncate">{t.description}</td>
                <td className="py-3 font-medium">{formatCurrency(t.amount)}</td>
                <td className="py-3">
                  <Badge variant={t.type === 'INCOME' ? 'success' : 'secondary'}>{t.type}</Badge>
                </td>
                <td className="py-3 text-muted-foreground">{t.suggestedCategoryName || 'Uncategorized'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {transactions.length > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
          <span>
            Showing {start + 1}–{end} of {transactions.length} transactions
          </span>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p - 1)}
              disabled={page === 1}
            >
              Previous
            </Button>
            <span className="text-foreground">Page {page} of {totalPages}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={page === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
