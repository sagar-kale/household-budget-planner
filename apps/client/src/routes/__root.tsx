import { createRootRouteWithContext, Outlet, redirect } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { store } from '@/app/store';
import { AppShell } from '@/components/layout/AppShell';

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: ({ location }) => {
    const isAuthenticated = store.getState().auth.isAuthenticated;
    const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
    if (!isAuthenticated && !isAuthPage) {
      throw redirect({ to: '/login' });
    }
    if (isAuthenticated && isAuthPage) {
      throw redirect({ to: '/' });
    }
  },
  component: () => {
    const isAuthenticated = store.getState().auth.isAuthenticated;
    if (!isAuthenticated) return <Outlet />;
    return <AppShell />;
  },
});
