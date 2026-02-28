import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, FileText, AlertCircle } from 'lucide-react';
import { DropZone } from '@/components/import/DropZone';
import { ReviewTable } from '@/components/import/ReviewTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { setUploading, setReviewing, setDone, reset, setError, setSelectedAccount } from '@/app/slices/importSlice';
import { setActiveMonth } from '@/app/slices/uiSlice';
import api from '@/lib/api';
import { toast } from 'sonner';
import { ImportStatementResponse } from '@budget-planner/shared';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/import')({ component: ImportPage });

function ImportPage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { step, sessionId, transactions, filename, error, selectedAccountId } = useAppSelector(s => s.import);
  const { accounts } = useAppSelector(s => s.account);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => {
      dispatch(setUploading());
      const form = new FormData();
      form.append('file', file);
      if (selectedAccountId) form.append('accountId', selectedAccountId);
      return api.post<ImportStatementResponse>('/api/import/statement', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).then(r => r.data);
    },
    onSuccess: (data) => {
      dispatch(setReviewing({ sessionId: data.sessionId, transactions: data.transactions, filename: data.filename }));
      toast.success(`${data.count} transactions ready to review`, { description: data.filename });
    },
    onError: () => {
      dispatch(setError('Failed to process file. Check it is a valid Starling Bank statement and try again.'));
      toast.error('Import failed', { description: 'Could not process the file. Please try again.' });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: () => api.post('/api/import/confirm', {
      sessionId,
      accountId: selectedAccountId ?? undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      // Jump dashboard to the most recent imported month so it shows data immediately
      const dated = transactions.filter(t => t.date).sort((a, b) => b.date.localeCompare(a.date));
      if (dated.length > 0) {
        const d = new Date(dated[0].date);
        dispatch(setActiveMonth({ month: d.getMonth() + 1, year: d.getFullYear() }));
      }
      dispatch(setDone());
    },
  });

  const categorised = transactions.filter(t => t.suggestedCategoryId);
  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Import Bank Statement</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload your Starling Bank PDF statement — Claude AI will extract and categorise all transactions automatically.
        </p>
      </div>

      {step === 'idle' && (
        <div className="space-y-4">
          {/* Step 1: Pick account */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Step 1 — Which account is this statement for?</CardTitle>
            </CardHeader>
            <CardContent>
              {accounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">Loading accounts...</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {accounts.map(acc => (
                    <button
                      key={acc.id}
                      onClick={() => dispatch(setSelectedAccount(acc.id))}
                      className={cn(
                        'flex items-center gap-2.5 px-4 py-3 rounded-lg border-2 transition-all text-left',
                        selectedAccountId === acc.id
                          ? 'border-current shadow-sm'
                          : 'border-border hover:border-muted-foreground/50'
                      )}
                      style={selectedAccountId === acc.id ? { borderColor: acc.color, backgroundColor: acc.color + '10' } : {}}
                    >
                      <div
                        className="h-8 w-8 rounded-full flex-shrink-0"
                        style={{ backgroundColor: acc.color + '30' }}
                      >
                        <div className="h-full w-full flex items-center justify-center">
                          <div className="h-3 w-3 rounded-full" style={{ backgroundColor: acc.color }} />
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{acc.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{acc.type.toLowerCase()} account</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 2: Upload PDF */}
          <div className={cn('transition-opacity', !selectedAccountId && 'opacity-40 pointer-events-none')}>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold">
                      Step 2 — Upload PDF
                      {selectedAccount && (
                        <span className="ml-2 font-normal text-muted-foreground">
                          for <span className="font-semibold" style={{ color: selectedAccount.color }}>{selectedAccount.name}</span>
                        </span>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {error && (
                      <div className="flex items-start gap-2 p-3 mb-4 rounded-lg bg-destructive/10 text-destructive text-sm">
                        <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                        {error}
                      </div>
                    )}
                    <DropZone
                      onDrop={(file) => uploadMutation.mutate(file)}
                      disabled={!selectedAccountId}
                    />
                  </CardContent>
                </Card>
              </div>
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">How it works</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm text-muted-foreground">
                    <div className="flex gap-2"><span className="font-bold text-foreground">1.</span><span>Pick which account the statement belongs to</span></div>
                    <div className="flex gap-2"><span className="font-bold text-foreground">2.</span><span>Download your PDF from the Starling app and drop it here</span></div>
                    <div className="flex gap-2"><span className="font-bold text-foreground">3.</span><span>Claude reads and categorises every transaction</span></div>
                    <div className="flex gap-2"><span className="font-bold text-foreground">4.</span><span>Review, then confirm to import</span></div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-sm">Starling Bank tip</CardTitle></CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    In the Starling app: <strong className="text-foreground">Account → Statements → Export as CSV</strong> (or Download PDF). You can export 1 month or up to 1 year at once — the importer handles both.
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 'uploading' && (
        <Card>
          <CardContent className="py-20 text-center space-y-4">
            <div className="text-5xl animate-pulse">🤖</div>
            <div>
              <p className="font-semibold text-lg">Claude is reading your statement...</p>
              {selectedAccount && (
                <p className="text-sm mt-1" style={{ color: selectedAccount.color }}>
                  {selectedAccount.name}
                </p>
              )}
              <p className="text-sm text-muted-foreground mt-1">
                Extracting transactions from <span className="font-medium">{filename}</span>
              </p>
              <p className="text-sm text-muted-foreground mt-3">This usually takes 15–30 seconds</p>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'reviewing' && (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle>Review Transactions</CardTitle>
                <CardDescription className="mt-1 flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5" />
                  {filename} — {transactions.length} found, {categorised.length} categorised
                  {selectedAccount && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium text-white" style={{ backgroundColor: selectedAccount.color }}>
                      {selectedAccount.name}
                    </span>
                  )}
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => dispatch(reset())}>Cancel</Button>
                <Button size="sm" onClick={() => confirmMutation.mutate()} disabled={confirmMutation.isPending || categorised.length === 0}>
                  {confirmMutation.isPending ? 'Importing...' : `Import ${categorised.length} transactions`}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ReviewTable transactions={transactions} />
          </CardContent>
        </Card>
      )}

      {step === 'done' && (
        <Card>
          <CardContent className="py-20 text-center space-y-4">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
            <div>
              <p className="text-xl font-semibold">Import complete!</p>
              <p className="text-muted-foreground mt-1">{categorised.length} transactions added.</p>
              {selectedAccount && (
                <span className="inline-flex items-center gap-1 mt-2 px-3 py-1 rounded-full text-sm font-medium text-white" style={{ backgroundColor: selectedAccount.color }}>
                  {selectedAccount.name}
                </span>
              )}
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="outline" onClick={() => dispatch(reset())}>Import another</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
