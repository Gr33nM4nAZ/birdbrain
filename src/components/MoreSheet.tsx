import { Link, useLocation } from 'react-router-dom';
import { 
  Building2, Egg, Droplets, Thermometer, FlameKindling, Warehouse, Baby,
  DollarSign, ShoppingBag, Package, Settings, Users, Layers, MessageSquareText,
  ClipboardList, Calendar, Box, Crown, Star, Shield, Moon, Sun, LogOut, ChevronDown,
  Sparkles, TrendingUp
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { useSuperAdmin } from '@/hooks/useSuperAdmin';
import { useNavigationStats } from '@/hooks/useNavigationStats';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
}

interface NavGroup {
  title: string;
  items: NavItem[];
  requiresPaid?: boolean; // If true, hidden for free tier
}

const navGroups: NavGroup[] = [
  {
    title: 'Flock Management',
    items: [
      { title: 'Breeds', url: '/breeds', icon: Layers },
      { title: 'Flocks', url: '/flocks', icon: Users },
      { title: 'Story Builder', url: '/share-templates', icon: MessageSquareText },
    ],
  },
  {
    title: 'Farm Infrastructure',
    items: [
      { title: 'Housing', url: '/housing', icon: Building2 },
      { title: 'Nesting Boxes', url: '/nesting-boxes', icon: Egg },
      { title: 'Feed & Water', url: '/stations', icon: Droplets },
      { title: 'Cartons', url: '/cartons', icon: Box },
    ],
  },
  {
    title: 'Duties',
    items: [
      { title: 'Duty Calendar', url: '/duty-calendar', icon: Calendar },
      { title: 'Duty Templates', url: '/duty-templates', icon: ClipboardList },
    ],
  },
  {
    title: 'Hatchery Hub',
    requiresPaid: true,
    items: [
      { title: 'Incubators', url: '/incubators', icon: Thermometer },
      { title: 'Active Batches', url: '/incubation-batches', icon: FlameKindling },
      { title: 'Brooders', url: '/brooders', icon: Warehouse },
      { title: 'Chick Nursery', url: '/chick-nursery', icon: Baby },
    ],
  },
  {
    title: 'Commercial',
    requiresPaid: true,
    items: [
      { title: 'Expenses', url: '/expenses', icon: DollarSign },
      { title: 'Sales', url: '/sales', icon: ShoppingBag },
      { title: 'Presales', url: '/presales', icon: Package },
    ],
  },
  {
    title: 'Settings',
    items: [
      { title: 'Account', url: '/account', icon: Settings },
      { title: 'Team', url: '/farm-team', icon: Users },
      { title: 'Manage Farms', url: '/farms', icon: Building2 },
    ],
  },
];

// Map URL to nav item for the frequently used section
const allNavItems: NavItem[] = navGroups.flatMap(g => g.items);
const navItemByUrl = new Map(allNavItems.map(item => [item.url, item]));

export function MoreSheet({ open, onOpenChange }: MoreSheetProps) {
  const location = useLocation();
  const { signOut } = useAuth();
  const { farms, currentFarm, setCurrentFarm } = useFarm();
  const { isAlphaFoundingMember, isFoundingMember, isFreeTier, canUseIncubation, hasFeature } = useSubscription();
  const { isSuperAdmin } = useSuperAdmin();
  const { theme, setTheme } = useTheme();
  const { getTopMorePages, getPageScore } = useNavigationStats();

  const isActive = (path: string) => location.pathname.startsWith(path);
  const handleNav = () => onOpenChange(false);

  const cycleTheme = () => {
    if (theme === 'light') setTheme('dark');
    else if (theme === 'dark') setTheme('system');
    else setTheme('light');
  };

  const tierBadge = isAlphaFoundingMember 
    ? { label: 'Alpha Founder', icon: Crown, className: 'bg-farm-gold/20 text-farm-gold border-farm-gold/30' }
    : isFoundingMember 
    ? { label: 'Founding Tester', icon: Star, className: 'bg-primary/20 text-primary border-primary/30' }
    : null;

  // Check if user can access paid groups
  const hasPaidAccess = !isFreeTier || isFoundingMember || isAlphaFoundingMember;

  // Get frequently used pages (only from More sheet links)
  const frequentPaths = getTopMorePages(3);
  const frequentItems = frequentPaths
    .map(path => navItemByUrl.get(path))
    .filter((item): item is NavItem => !!item);

  // Sort items within each group by usage score
  const sortByUsage = (items: NavItem[]): NavItem[] => {
    return [...items].sort((a, b) => getPageScore(b.url) - getPageScore(a.url));
  };

  // Filter groups based on subscription
  const visibleGroups = navGroups.filter(group => {
    if (!group.requiresPaid) return true;
    return hasPaidAccess;
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] rounded-t-2xl pb-safe">
        <SheetHeader className="pb-2">
          <div className="flex items-center justify-between">
            <SheetTitle className="font-heading text-lg">More</SheetTitle>
            <div className="flex items-center gap-2">
              {tierBadge && (
                <Badge variant="outline" className={`text-xs ${tierBadge.className}`}>
                  <tierBadge.icon className="h-3 w-3 mr-1" />
                  {tierBadge.label}
                </Badge>
              )}
              <Button variant="ghost" size="icon" onClick={cycleTheme} className="h-8 w-8">
                <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              </Button>
            </div>
          </div>
        </SheetHeader>

        {/* Farm Selector */}
        {farms.length > 1 && (
          <div className="mb-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between">
                  <span className="truncate">{currentFarm?.farm_name || 'Select Farm'}</span>
                  <ChevronDown className="h-4 w-4 ml-2 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {farms.map((farm) => (
                  <DropdownMenuItem 
                    key={farm.id} 
                    onClick={() => { setCurrentFarm(farm); handleNav(); }}
                    className={currentFarm?.id === farm.id ? 'bg-accent' : ''}
                  >
                    {farm.farm_name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        <div className="overflow-y-auto max-h-[60vh] space-y-5 pr-1">
          {/* Frequently Used Section */}
          {frequentItems.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-2 px-1 flex items-center gap-1.5">
                <TrendingUp className="h-3 w-3" />
                Frequently Used
              </p>
              <div className="grid grid-cols-3 gap-2">
                {frequentItems.map((item) => (
                  <Link
                    key={item.url}
                    to={item.url}
                    onClick={handleNav}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-colors ${
                      isActive(item.url)
                        ? 'bg-primary/10 text-primary'
                        : 'bg-primary/5 text-foreground hover:bg-primary/10 border border-primary/10'
                    }`}
                  >
                    <item.icon className="h-5 w-5" />
                    <span className="text-[11px] font-medium leading-tight">{item.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {visibleGroups.map((group) => (
            <div key={group.title}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-2 px-1">
                {group.title}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {sortByUsage(group.items).map((item) => (
                  <Link
                    key={item.url}
                    to={item.url}
                    onClick={handleNav}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-colors ${
                      isActive(item.url)
                        ? 'bg-primary/10 text-primary'
                        : 'bg-muted/50 text-foreground hover:bg-muted'
                    }`}
                  >
                    <item.icon className="h-5 w-5" />
                    <span className="text-[11px] font-medium leading-tight">{item.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}

          {/* Unlock More Features card for Free tier */}
          {isFreeTier && !isFoundingMember && !isAlphaFoundingMember && (
            <Link
              to="/apply"
              onClick={handleNav}
              className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 hover:from-primary/15 hover:to-accent/15 transition-colors"
            >
              <Sparkles className="h-5 w-5 text-primary shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">Unlock More Features</p>
                <p className="text-xs text-muted-foreground">Hatchery, Commercial tools & more</p>
              </div>
            </Link>
          )}

          {/* Admin link */}
          {isSuperAdmin && (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-2 px-1">
                Admin
              </p>
              <Link
                to="/admin"
                onClick={handleNav}
                className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
              >
                <Shield className="h-5 w-5" />
                <span className="text-sm font-medium">Admin Panel</span>
              </Link>
            </div>
          )}

          {/* Sign out */}
          <Button 
            variant="ghost" 
            className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => { signOut(); handleNav(); }}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
