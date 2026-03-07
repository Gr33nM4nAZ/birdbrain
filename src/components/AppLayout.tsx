import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { NotificationBell } from './NotificationBell';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { BottomNav } from './BottomNav';
import { useIsMobile } from '@/hooks/use-mobile';
import { useFarm } from '@/hooks/useFarm';
import { useNavigationStats } from '@/hooks/useNavigationStats';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const isMobile = useIsMobile();
  const { currentFarm } = useFarm();
  const location = useLocation();
  const { trackVisit } = useNavigationStats();

  useEffect(() => {
    trackVisit(location.pathname);
  }, [location.pathname, trackVisit]);

  if (isMobile) {
    return (
      <div className="min-h-screen flex flex-col w-full bg-background">
        {/* Simplified mobile header */}
        <header className="h-14 flex items-center justify-between border-b border-border px-4 bg-card sticky top-0 z-40">
          <div className="flex items-center gap-2.5">
            <img src="/birdbrain-logo.png" alt="BirdBrain" className="w-7 h-7 object-contain" />
            <span className="font-heading font-bold text-foreground text-sm truncate max-w-[180px]">
              {currentFarm?.farm_name || 'BirdBrain'}
            </span>
          </div>
          <NotificationBell />
        </header>
        {/* Content with bottom padding for nav bar */}
        <div className="flex-1 p-4 pb-20 bg-background overflow-y-auto overflow-x-hidden">
          <NotificationPermissionBanner />
          {children}
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <SidebarInset className="flex-1 w-full">
          <header className="h-14 flex items-center justify-between border-b border-border px-4 bg-card">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
            <NotificationBell />
          </header>
          <div className="flex-1 p-4 sm:p-6 bg-background min-h-screen-safe overflow-y-auto overflow-x-hidden">
            <NotificationPermissionBanner />
            {children}
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
