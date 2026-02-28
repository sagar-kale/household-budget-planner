import { createFileRoute } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { addMessage, setLoading, setCurrentMessage } from '@/app/slices/chatSlice';
import api from '@/lib/api';
import { AIChatResponse } from '@budget-planner/shared';

export const Route = createFileRoute('/ai-chat')({ component: AIChatPage });

function AIChatPage() {
  const dispatch = useAppDispatch();
  const { history, isLoading, currentMessage } = useAppSelector(s => s.chat);
  const { activeAccountId, accounts } = useAppSelector(s => s.account);
  const activeAccount = accounts.find(a => a.id === activeAccountId);

  const mutation = useMutation({
    mutationFn: (msg: string) => {
      dispatch(addMessage({ role: 'user', content: msg, timestamp: new Date().toISOString() }));
      dispatch(setLoading(true));
      return api.post<AIChatResponse>('/api/ai/chat', { message: msg, history, accountId: activeAccountId ?? undefined }).then(r => r.data);
    },
    onSuccess: (data) => {
      dispatch(addMessage({ role: 'assistant', content: data.message, timestamp: new Date().toISOString() }));
      dispatch(setLoading(false));
    },
    onError: () => dispatch(setLoading(false)),
  });

  const handleSend = () => {
    if (!currentMessage.trim()) return;
    const msg = currentMessage;
    dispatch(setCurrentMessage(''));
    mutation.mutate(msg);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold">AI Financial Assistant</h1>
      <Card className="h-[500px] flex flex-col">
        <CardHeader className="border-b pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Ask anything about your finances</CardTitle>
            {activeAccount ? (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeAccount.color }} />
                {activeAccount.name}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">All accounts</span>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
          {history.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <p className="text-lg">👋 Hi! I'm your AI financial advisor.</p>
              <p className="text-sm mt-2">Try: "How much did I spend on food?" or "Am I on track with my budget?"</p>
            </div>
          )}
          {history.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
              }`}>
                {msg.role === 'assistant' ? (
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-0.5">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-0.5">{children}</ol>,
                      li: ({ children }) => <li>{children}</li>,
                      strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                      h3: ({ children }) => <h3 className="font-semibold mt-2 mb-1">{children}</h3>,
                      h4: ({ children }) => <h4 className="font-medium mt-1.5 mb-0.5">{children}</h4>,
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-lg px-4 py-2 text-sm text-muted-foreground animate-pulse">
                Thinking...
              </div>
            </div>
          )}
        </CardContent>
        <div className="p-4 border-t flex gap-2">
          <Input
            placeholder="Ask about your finances..."
            value={currentMessage}
            onChange={e => dispatch(setCurrentMessage(e.target.value))}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
          />
          <Button onClick={handleSend} disabled={isLoading || !currentMessage.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
