import { useState, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, Bird, Building2, Users, Layers, Box, Egg,
  LogOut, Settings, ChevronDown,
  Thermometer, Baby, FlameKindling, Warehouse,
  CheckSquare, ClipboardList, Calendar,
  DollarSign, ShoppingBag, Package, Sparkles,
  MessageSquareText, Moon, Sun, Crown, Star, Shield,
  Droplets, Lock
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { useSuperAdmin } from '@/hooks/useSuperAdmin';
import { useUpgradePricing } from '@/hooks/useUpgradePricing';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// Feature key mapping for locked sections
const sectionFeatureKeys: Record<string, string> = {
  'Team': 'team_members',
  'Hatchery Hub': 'incubation',
  'Commercial': 'sales',
};

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
  badge?: string | number;
}

interface NavGroup {
  title: string;
  icon: React.ElementType;
  items?: NavItem[];
  url?: string; // direct link (no flyout)
}

const navGroups: NavGroup[] = [
  {
    title: 'Dashboard',
    icon: Home,
    url: '/dashboard',
  },
  {
    title: 'Team',
    icon: Users,
    url: '/farm-team',
  },
  {
    title: 'Flock Management',
    icon: Bird,
    items: [
      { title: 'Birds', url: '/birds', icon: Bird },
      { title: 'Breeds', url: '/breeds', icon: Layers },
      { title: 'Flocks', url: '/flocks', icon: Users },
      { title: 'Story Builder', url: '/share-templates', icon: MessageSquareText },
    ],
  },
  {
    title: 'Infrastructure',
    icon: Building2,
    items: [
      { title: 'Housing', url: '/housing', icon: Building2 },
      { title: 'Nesting Boxes', url: '/nesting-boxes', icon: Egg },
      { title: 'Feed & Water', url: '/stations', icon: Droplets },
    ],
  },
  {
    title: 'Egg Storage',
    icon: Egg,
    items: [
      { title: 'Cartons', url: '/cartons', icon: Box },
    ],
  },
  {
    title: 'Farm Duties',
    icon: CheckSquare,
    items: [
      { title: 'My Duties', url: '/duties', icon: ClipboardList },
      { title: 'Duty Calendar', url: '/duty-calendar', icon: Calendar },
      { title: 'Duty Templates', url: '/duty-templates', icon: Settings },
    ],
  },
  {
    title: 'Hatchery Hub',
    icon: FlameKindling,
    items: [
      { title: 'Incubators', url: '/incubators', icon: Thermometer },
      { title: 'Active Batches', url: '/incubation-batches', icon: FlameKindling },
      { title: 'Brooders', url: '/brooders', icon: Warehouse },
      { title: 'Chick Nursery', url: '/chick-nursery', icon: Baby },
    ],
  },
  {
    title: 'Commercial',
    icon: DollarSign,
    items: [
      { title: 'Expenses', url: '/expenses', icon: DollarSign },
      { title: 'Sales', url: '/sales', icon: ShoppingBag },
      { title: 'Presales', url: '/presales', icon: Package },
    ],
  },
];

// Locked Feature Indicator (inline for flyout)
function LockedBadge({ featureKey }: { featureKey: string }) {
  const { getPricing } = useUpgradePricing();
  const pricing = getPricing(featureKey);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-help ml-auto">
          <Lock className="h-3 w-3 text-muted-foreground/70" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="right" className="text-xs max-w-[180px]">
        <p>Locked — {pricing ? `from ${pricing.monthly}` : 'Upgrade to unlock'}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { farms, currentFarm, setCurrentFarm } = useFarm();
  const { isAlphaFoundingMember, isFoundingMember, isFreeTier } = useSubscription();
  const { isSuperAdmin } = useSuperAdmin();
  const { theme, setTheme } = useTheme();
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const isActive = useCallback((path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard' || location.pathname === '/';
    return location.pathname.startsWith(path);
  }, [location.pathname]);

  const isGroupActive = useCallback((group: NavGroup) => {
    if (group.url) return isActive(group.url);
    return group.items?.some(item => isActive(item.url)) ?? false;
  }, [isActive]);

  const shouldShowLock = (featureKey: string): boolean => {
    if (isAlphaFoundingMember || isFoundingMember) return false;
    return isFreeTier;
  };

  const cycleTheme = () => {
    if (theme === 'light') setTheme('dark');
    else if (theme === 'dark') setTheme('system');
    else setTheme('light');
  };

  const handleGroupClick = (group: NavGroup) => {
    if (group.url) {
      navigate(group.url);
      setOpenGroup(null);
    } else {
      setOpenGroup(prev => prev === group.title ? null : group.title);
    }
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className="fixed left-0 top-0 bottom-0 z-30 flex">
        {/* Icon Rail */}
        <div className="w-16 bg-card border-r border-border flex flex-col items-center py-3 gap-1">
          {/* Logo / Farm Selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-accent transition-colors mb-2 focus:outline-none">
                <img src="/birdbrain-logo.png" alt="BirdBrain" className="w-7 h-7 object-contain" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-56">
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Farms
              </div>
              {farms.map((farm) => (
                <DropdownMenuItem
                  key={farm.id}
                  onClick={() => setCurrentFarm(farm)}
                  className={currentFarm?.id === farm.id ? 'bg-accent' : ''}
                >
                  <span className="truncate">{farm.farm_name}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/farms" className="w-full">
                  <Settings className="h-4 w-4 mr-2" />
                  Manage Farms
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Nav Group Icons */}
          <nav className="flex-1 flex flex-col items-center gap-0.5 w-full px-2 overflow-y-auto">
            {navGroups.map((group) => {
              const active = isGroupActive(group);
              const isOpen = openGroup === group.title;
              const featureKey = sectionFeatureKeys[group.title];
              const locked = featureKey && shouldShowLock(featureKey);

              return (
                <Tooltip key={group.title}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => handleGroupClick(group)}
                      className={cn(
                        'relative w-full aspect-square rounded-lg flex items-center justify-center transition-all duration-150',
                        'hover:bg-accent hover:text-accent-foreground',
                        active && 'bg-primary/10 text-primary',
                        isOpen && 'bg-accent text-accent-foreground',
                        !active && !isOpen && 'text-muted-foreground'
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary" />
                      )}
                      <group.icon className="h-5 w-5" />
                      {locked && (
                        <Lock className="absolute top-0.5 right-0.5 h-2.5 w-2.5 text-muted-foreground/60" />
                      )}
                    </button>
                  </TooltipTrigger>
                  {!isOpen && (
                    <TooltipContent side="right" className="text-xs font-medium">
                      {group.title}
                    </TooltipContent>
                  )}
                </Tooltip>
              );
            })}
          </nav>

          {/* Footer Icons */}
          <div className="flex flex-col items-center gap-1 pt-2 border-t border-border w-full px-2">
            {/* Super Admin */}
            {isSuperAdmin && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    to="/admin"
                    className="w-full aspect-square rounded-lg flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <Shield className="h-5 w-5" />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs">Admin Panel</TooltipContent>
              </Tooltip>
            )}

            {/* Theme Toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={cycleTheme}
                  className="w-full aspect-square rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                  <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">Theme: {theme}</TooltipContent>
            </Tooltip>

            {/* Settings */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to="/account"
                  className={cn(
                    'w-full aspect-square rounded-lg flex items-center justify-center transition-colors',
                    isActive('/account') ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                >
                  <Settings className="h-4 w-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">Account Settings</TooltipContent>
            </Tooltip>

            {/* Sign Out */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={signOut}
                  className="w-full aspect-square rounded-lg flex items-center justify-center text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">Sign Out</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Flyout Panel */}
        {openGroup && (() => {
          const group = navGroups.find(g => g.title === openGroup);
          if (!group?.items) return null;
          const featureKey = sectionFeatureKeys[group.title];
          const locked = featureKey && shouldShowLock(featureKey);

          return (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-[-1]"
                onClick={() => setOpenGroup(null)}
              />
              {/* Panel */}
              <div className="w-52 bg-popover border-r border-border shadow-lg animate-in slide-in-from-left-2 duration-150 flex flex-col">
                <div className="px-4 pt-4 pb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.title}
                  </h3>
                  {locked && (
                    <LockedBadge featureKey={featureKey!} />
                  )}
                </div>
                <nav className="flex-1 px-2 pb-3 space-y-0.5">
                  {group.items.map((item) => (
                    <Link
                      key={item.url}
                      to={item.url}
                      onClick={() => setOpenGroup(null)}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                        isActive(item.url)
                          ? 'bg-primary/10 text-primary font-medium'
                          : 'text-popover-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.title}</span>
                      {item.badge && (
                        <Badge variant="secondary" className="ml-auto h-5 px-1.5 text-xs">
                          {item.badge}
                        </Badge>
                      )}
                    </Link>
                  ))}
                </nav>

                {/* Membership badge in flyout footer */}
                {locked && (
                  <div className="px-3 pb-3">
                    <Button asChild size="sm" variant="outline" className="w-full text-xs">
                      <Link to="/apply">Apply for Free Access</Link>
                    </Button>
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>
    </TooltipProvider>
  );
}
