import { useQuery } from '@tanstack/react-query';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { setAccounts, setActiveAccount } from '@/app/slices/accountSlice';
import { Account } from '@budget-planner/shared';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';

export function AccountSelector() {
  const dispatch = useAppDispatch();
  const { accounts, activeAccountId } = useAppSelector(s => s.account);
  const isAuthenticated = useAppSelector(s => s.auth.isAuthenticated);

  const { data } = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => api.get('/api/accounts').then(r => r.data),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (data) dispatch(setAccounts(data));
  }, [data, dispatch]);

  if (!accounts.length) return null;

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => dispatch(setActiveAccount(null))}
        className={cn(
          'px-3 py-1 rounded-full text-xs font-medium transition-colors',
          activeAccountId === null
            ? 'bg-foreground text-background'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted'
        )}
      >
        All
      </button>
      {accounts.map(acc => (
        <button
          key={acc.id}
          onClick={() => dispatch(setActiveAccount(acc.id))}
          className={cn(
            'px-3 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5',
            activeAccountId === acc.id
              ? 'text-white'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted'
          )}
          style={activeAccountId === acc.id ? { backgroundColor: acc.color } : {}}
        >
          <span
            className="h-1.5 w-1.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: activeAccountId === acc.id ? 'white' : acc.color }}
          />
          {acc.name}
        </button>
      ))}
    </div>
  );
}
