import { Link } from '@tanstack/react-router';
import { LayoutDashboard, Receipt, BarChart3, MessageSquare, Upload, X, Settings, CreditCard, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { toggleSidebar } from '@/app/slices/uiSlice';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/transactions', icon: Receipt, label: 'Transactions' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/ai-chat', icon: MessageSquare, label: 'AI Chat' },
  { to: '/import', icon: Upload, label: 'Import Statement' },
  { to: '/accounts', icon: CreditCard, label: 'Accounts' },
  { to: '/settings', icon: Settings, label: 'Budget Limits' },
];

export function Sidebar() {
  const dispatch = useAppDispatch();
  const open = useAppSelector(s => s.ui.sidebarOpen);
  const importStep = useAppSelector(s => s.import.step);
  const isImporting = importStep === 'uploading';

  return (
    <>
      {open && (
        <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r bg-card flex flex-col">
          <div className="flex items-center justify-between p-6 border-b">
            <div className="flex items-center gap-2">
              <span className="text-2xl">💰</span>
              <span className="font-bold text-lg">Budget Planner</span>
            </div>
            <button onClick={() => dispatch(toggleSidebar())} className="md:hidden">
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="flex-1 p-4 space-y-1">
            {navItems.map(({ to, icon: Icon, label }) => {
              const isImportLink = to === '/import';
              return (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-accent',
                    '[&.active]:bg-primary [&.active]:text-primary-foreground'
                  )}
                >
                  {isImportLink && isImporting
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Icon className="h-4 w-4" />
                  }
                  {label}
                  {isImportLink && isImporting && (
                    <span className="ml-auto text-xs font-normal text-amber-500 animate-pulse">Processing…</span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>
      )}
    </>
  );
}
