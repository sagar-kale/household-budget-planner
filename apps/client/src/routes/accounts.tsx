import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, CreditCard } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAppDispatch } from '@/hooks/useAppDispatch';
import { setAccounts } from '@/app/slices/accountSlice';
import api from '@/lib/api';
import { Account, CreateAccountRequest } from '@budget-planner/shared';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/accounts')({ component: AccountsPage });

const PRESET_COLORS = [
  '#6366f1', '#ec4899', '#22c55e', '#f97316', '#3b82f6',
  '#eab308', '#8b5cf6', '#06b6d4', '#ef4444', '#64748b',
];

function AccountsPage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => api.get('/api/accounts').then(r => r.data),
    onSuccess: (data) => dispatch(setAccounts(data)),
  } as Parameters<typeof useQuery>[0]);

  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'PERSONAL' | 'JOINT'>('PERSONAL');
  const [newColor, setNewColor] = useState('#6366f1');

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; color?: string } }) =>
      api.put(`/api/accounts/${id}`, data).then(r => r.data),
    onSuccess: (data) => {
      invalidate();
      setEditing(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/accounts/${id}`),
    onSuccess: invalidate,
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (msg) alert(msg);
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateAccountRequest) => api.post('/api/accounts', data).then(r => r.data),
    onSuccess: () => {
      invalidate();
      setShowAdd(false);
      setNewName('');
      setNewType('PERSONAL');
      setNewColor('#6366f1');
    },
  });

  const startEdit = (acc: Account) => {
    setEditing(acc.id);
    setEditName(acc.name);
    setEditColor(acc.color);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your bank accounts. Transactions are tagged per account so you can filter your budget view.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">Your Accounts</CardTitle>
              <CardDescription>Personal and joint Starling accounts</CardDescription>
            </div>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowAdd(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add account
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {accounts.map(acc => (
              <div key={acc.id} className="flex items-center gap-3 px-5 py-4">
                <div
                  className="h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: acc.color + '25' }}
                >
                  <CreditCard className="h-4.5 w-4.5" style={{ color: acc.color }} />
                </div>

                {editing === acc.id ? (
                  <div className="flex-1 flex items-center gap-2">
                    <Input
                      className="h-8 text-sm flex-1"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') updateMutation.mutate({ id: acc.id, data: { name: editName, color: editColor } });
                        if (e.key === 'Escape') setEditing(null);
                      }}
                      autoFocus
                    />
                    <div className="flex gap-1">
                      {PRESET_COLORS.map(c => (
                        <button
                          key={c}
                          className={cn('h-5 w-5 rounded-full border-2 transition-transform', editColor === c ? 'border-foreground scale-110' : 'border-transparent')}
                          style={{ backgroundColor: c }}
                          onClick={() => setEditColor(c)}
                        />
                      ))}
                    </div>
                    <Button size="icon" className="h-8 w-8" onClick={() => updateMutation.mutate({ id: acc.id, data: { name: editName, color: editColor } })}>
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(null)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{acc.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{acc.type.toLowerCase()} account</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => startEdit(acc)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteMutation.mutate(acc.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}

            {showAdd && (
              <div className="px-5 py-4 space-y-3 bg-muted/30">
                <div className="flex gap-2">
                  <Input
                    className="h-8 text-sm flex-1"
                    placeholder="Account name (e.g. My Starling)"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    autoFocus
                  />
                  <select
                    className="h-8 text-sm border rounded-md px-2 bg-background"
                    value={newType}
                    onChange={e => setNewType(e.target.value as 'PERSONAL' | 'JOINT')}
                  >
                    <option value="PERSONAL">Personal</option>
                    <option value="JOINT">Joint</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Colour:</span>
                  {PRESET_COLORS.map(c => (
                    <button
                      key={c}
                      className={cn('h-5 w-5 rounded-full border-2 transition-transform', newColor === c ? 'border-foreground scale-110' : 'border-transparent')}
                      style={{ backgroundColor: c }}
                      onClick={() => setNewColor(c)}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => createMutation.mutate({ name: newName, type: newType, color: newColor })} disabled={!newName.trim() || createMutation.isPending}>
                    {createMutation.isPending ? 'Adding...' : 'Add account'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-muted bg-muted/20">
        <CardContent className="p-5 text-sm text-muted-foreground space-y-1">
          <p className="font-medium text-foreground">How accounts work</p>
          <p>Each bank statement you import is tagged to one account. Use the <strong className="text-foreground">All</strong> filter in the header to see your full household picture, or click an account to view just that account's spending.</p>
          <p className="mt-2">Budgets always apply to the full household across all accounts.</p>
        </CardContent>
      </Card>
    </div>
  );
}
