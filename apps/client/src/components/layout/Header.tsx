import { Menu, LogOut, User, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { toggleSidebar, setActiveMonth } from '@/app/slices/uiSlice';
import { logout } from '@/app/slices/authSlice';
import { useNavigate } from '@tanstack/react-router';
import { getMonthName } from '@/lib/utils';
import { AccountSelector } from './AccountSelector';

export function Header() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(s => s.auth.user);
  const { activeMonth, activeYear } = useAppSelector(s => s.ui);

  const handleLogout = () => {
    dispatch(logout());
    navigate({ to: '/login' });
  };

  const prevMonth = () => {
    if (activeMonth === 1) {
      dispatch(setActiveMonth({ month: 12, year: activeYear - 1 }));
    } else {
      dispatch(setActiveMonth({ month: activeMonth - 1, year: activeYear }));
    }
  };

  const nextMonth = () => {
    const now = new Date();
    const isCurrentMonth = activeMonth === now.getMonth() + 1 && activeYear === now.getFullYear();
    if (isCurrentMonth) return;
    if (activeMonth === 12) {
      dispatch(setActiveMonth({ month: 1, year: activeYear + 1 }));
    } else {
      dispatch(setActiveMonth({ month: activeMonth + 1, year: activeYear }));
    }
  };

  const now = new Date();
  const isCurrentMonth = activeMonth === now.getMonth() + 1 && activeYear === now.getFullYear();

  return (
    <header className="h-14 border-b bg-card flex items-center justify-between px-4 gap-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => dispatch(toggleSidebar())}>
          <Menu className="h-4 w-4" />
        </Button>
        {/* Month navigator */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-semibold min-w-[120px] text-center">
            {getMonthName(activeMonth)} {activeYear}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={nextMonth}
            disabled={isCurrentMonth}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <AccountSelector />
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <User className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">{user?.name}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5 h-8 text-xs">
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>
    </header>
  );
}
