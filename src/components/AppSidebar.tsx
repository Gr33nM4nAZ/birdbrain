import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Home, Bird, Building2, Users, Layers, Box, Egg, 
  LogOut, ChevronDown, ChevronRight, Settings,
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
import { supabase } from '@/integrations/supabase/client';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from '@/components/ui/sidebar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// Feature key mapping for locked sections
const sectionFeatureKeys: Record<string, string> = {
  'Team': 'team_members',
  'Hatchery Hub': 'incubation',
  'Commercial': 'sales',
};

interface NavSection {
  title: string;
  icon?: React.ElementType;
  items: NavItem[];
  collapsible?: boolean;
  badge?: string | number;
  highlight?: boolean;
}

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
  badge?: string | number;
}

const navSections: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { title: 'Dashboard', url: '/dashboard', icon: Home },
      { title: 'Team', url: '/farm-team', icon: Users },
    ],
  },
  {
    title: 'Flock Management',
    icon: Bird,
    collapsible: true,
    items: [
      { title: 'Birds', url: '/birds', icon: Bird },
      { title: 'Breeds', url: '/breeds', icon: Layers },
      { title: 'Flocks', url: '/flocks', icon: Users },
      { title: 'Story Builder', url: '/share-templates', icon: MessageSquareText },
    ],
  },
  {
    title: 'Farm Infrastructure',
    icon: Building2,
    collapsible: true,
    items: [
      { title: 'Housing', url: '/housing', icon: Building2 },
      { title: 'Nesting Boxes', url: '/nesting-boxes', icon: Egg },
      { title: 'Feed & Water', url: '/stations', icon: Droplets },
    ],
  },
  {
    title: 'Egg Production',
    icon: Egg,
    collapsible: true,
    items: [
      { title: 'Egg Storage', url: '/cartons', icon: Box },
    ],
  },
  {
    title: 'Farm Duties',
    icon: CheckSquare,
    collapsible: true,
    highlight: true,
    items: [
      { title: 'My Duties', url: '/duties', icon: ClipboardList },
      { title: 'Duty Calendar', url: '/duty-calendar', icon: Calendar },
      { title: 'Duty Templates', url: '/duty-templates', icon: Settings },
    ],
  },
  {
    title: 'Hatchery Hub',
    icon: FlameKindling,
    collapsible: true,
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
    collapsible: true,
    items: [
      { title: 'Expenses', url: '/expenses', icon: DollarSign },
      { title: 'Sales', url: '/sales', icon: ShoppingBag },
      { title: 'Presales', url: '/presales', icon: Package },
      // TEMPORARILY HIDDEN - Credit-based feature store disabled pending legal review
      // { title: 'Features', url: '/features', icon: Sparkles },
    ],
  },
];

// Locked Feature Indicator Component
const LockedFeatureIndicator = ({ featureKey }: { featureKey: string }) => {
  const { getPricing, getFeatureName } = useUpgradePricing();
  const pricing = getPricing(featureKey);
  const featureName = getFeatureName(featureKey);
  
  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild>
        <span className="inline-flex cursor-help" onClick={(e) => e.stopPropagation()}>
          <Lock className="h-3 w-3 text-muted-foreground/70" />
        </span>
      </HoverCardTrigger>
      <HoverCardContent side="right" align="start" className="w-64 z-50">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            <h4 className="font-semibold text-sm">{featureName}</h4>
          </div>
          <p className="text-sm text-muted-foreground">
            Unlock this feature to access advanced capabilities.
          </p>
          {pricing && (
            <p className="text-sm font-medium">
              Starts at {pricing.monthly} or {pricing.yearly}
            </p>
          )}
          <Button asChild size="sm" className="w-full">
            <Link to="/apply">Apply for Free Access</Link>
          </Button>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};

export function AppSidebar() {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { farms, currentFarm, setCurrentFarm } = useFarm();
  const { isAlphaFoundingMember, isFoundingMember, isFreeTier } = useSubscription();
  const { isSuperAdmin } = useSuperAdmin();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check if a section should show lock icon
  const shouldShowLock = (featureKey: string): boolean => {
    // Don't show locks for founding members
    if (isAlphaFoundingMember || isFoundingMember) return false;
    // Only show for free tier
    return isFreeTier;
  };

  // Load sidebar state from database on mount
  useEffect(() => {
    const loadSidebarState = async () => {
      if (!user?.id) return;
      
      const { data } = await supabase
        .from('profiles')
        .select('sidebar_state')
        .eq('id', user.id)
        .single();
      
      // Get list of collapsible section titles
      const collapsibleSections = navSections
        .filter(s => s.collapsible)
        .map(s => s.title);
      
      if (data?.sidebar_state && typeof data.sidebar_state === 'object') {
        const savedState = data.sidebar_state as Record<string, boolean>;
        
        // Enforce accordion behavior: only keep first open section
        const openSectionKeys = Object.entries(savedState)
          .filter(([, value]) => value === true)
          .map(([key]) => key);
        
        // Find the first collapsible section that was open
        const firstOpenCollapsible = openSectionKeys.find(key => 
          collapsibleSections.includes(key)
        );
        
        // Create sanitized state with at most one section open
        const sanitizedState: Record<string, boolean> = {};
        collapsibleSections.forEach(title => {
          sanitizedState[title] = title === firstOpenCollapsible;
        });
        
        setOpenSections(sanitizedState);
      } else {
        // No saved state - default all sections to closed
        const defaultState: Record<string, boolean> = {};
        collapsibleSections.forEach(title => {
          defaultState[title] = false;
        });
        setOpenSections(defaultState);
      }
      setIsLoaded(true);
    };
    
    loadSidebarState();
  }, [user?.id]);

  // Save sidebar state to database (debounced)
  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(async () => {
      await supabase
        .from('profiles')
        .update({ sidebar_state: openSections })
        .eq('id', user.id);
    }, 500);
    
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [openSections, isLoaded, user?.id]);

  const isActive = (path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard' || location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const isSectionActive = (section: NavSection) => {
    return section.items.some(item => isActive(item.url));
  };

  // Accordion behavior: only one section open at a time
  const toggleSection = (title: string) => {
    setOpenSections(prev => {
      const isCurrentlyOpen = prev[title];
      // Close all sections, then open the clicked one (if it was closed)
      const newState: Record<string, boolean> = {};
      navSections.forEach(section => {
        if (section.collapsible) {
          newState[section.title] = false;
        }
      });
      if (!isCurrentlyOpen) {
        newState[title] = true;
      }
      return newState;
    });
  };

  // Theme toggle button for sidebar
  const ThemeToggleButton = () => {
    const { theme, setTheme } = useTheme();
    
    const cycleTheme = () => {
      if (theme === 'light') setTheme('dark');
      else if (theme === 'dark') setTheme('system');
      else setTheme('light');
    };
    
    return (
      <Button 
        variant="ghost" 
        size="icon"
        onClick={cycleTheme}
        className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
        title={`Theme: ${theme}`}
      >
        <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
        <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        <span className="sr-only">Toggle theme</span>
      </Button>
    );
  };

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <Link to="/dashboard" className="flex items-center gap-3">
          <img 
            src="/birdbrain-logo.png" 
            alt="BirdBrain" 
            className="w-10 h-10 object-contain"
          />
          <div>
            <h1 className="font-heading text-xl font-bold text-sidebar-foreground">BirdBrain</h1>
            <p className="text-xs text-sidebar-foreground/60">Farm Management</p>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        {/* Farm Selector */}
        {farms.length > 0 && (
          <div className="px-2 mb-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="outline" 
                  className="w-full justify-between bg-sidebar-accent border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent/80"
                >
                  <span className="truncate">{currentFarm?.farm_name || 'Select Farm'}</span>
                  <ChevronDown className="h-4 w-4 ml-2 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {farms.map((farm) => (
                  <DropdownMenuItem 
                    key={farm.id} 
                    onClick={() => setCurrentFarm(farm)}
                    className={currentFarm?.id === farm.id ? 'bg-accent' : ''}
                  >
                    {farm.farm_name}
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
          </div>
        )}

        {/* Navigation Sections */}
        {navSections.map((section) => (
          <SidebarGroup key={section.title} className="mb-1">
            {section.collapsible ? (
              <Collapsible
                open={openSections[section.title] ?? false}
                onOpenChange={() => toggleSection(section.title)}
              >
                <CollapsibleTrigger asChild>
                  <button
                    className={`flex items-center justify-between w-full px-2 py-1.5 text-xs uppercase tracking-wider rounded-md transition-colors ${
                      section.highlight
                        ? 'text-farm-terracotta font-semibold hover:bg-sidebar-accent/50'
                        : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/30'
                    } ${isSectionActive(section) ? 'bg-sidebar-accent/30' : ''}`}
                  >
                    <span className="flex items-center gap-2">
                      {section.icon && (
                        <section.icon className={`h-3.5 w-3.5 ${section.highlight ? 'animate-pulse' : ''}`} />
                      )}
                      {section.title}
                      {sectionFeatureKeys[section.title] && shouldShowLock(sectionFeatureKeys[section.title]) && (
                        <LockedFeatureIndicator featureKey={sectionFeatureKeys[section.title]} />
                      )}
                      {section.badge && (
                        <Badge variant="secondary" className="h-4 px-1 text-[10px] bg-farm-terracotta/20 text-farm-terracotta">
                          {section.badge}
                        </Badge>
                      )}
                    </span>
                    <ChevronRight 
                      className={`h-3.5 w-3.5 transition-transform ${
                        openSections[section.title] ? 'rotate-90' : ''
                      }`} 
                    />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarGroupContent className="mt-1">
                    <SidebarMenu>
                      {section.items.map((item) => (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton 
                            asChild 
                            isActive={isActive(item.url)}
                            className="transition-colors"
                          >
                            <Link to={item.url} className="flex items-center gap-3 pl-5">
                              <item.icon className="h-4 w-4" />
                              <span className="flex-1">{item.title}</span>
                              {item.badge && (
                                <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                                  {item.badge}
                                </Badge>
                              )}
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <>
                <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs uppercase tracking-wider">
                  {section.title}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton 
                          asChild 
                          isActive={isActive(item.url)}
                          className="transition-colors"
                        >
                          <Link to={item.url} className="flex items-center gap-3">
                            <item.icon className="h-5 w-5" />
                            <span className="flex items-center gap-2">
                              {item.title}
                              {sectionFeatureKeys[item.title] && shouldShowLock(sectionFeatureKeys[item.title]) && (
                                <LockedFeatureIndicator featureKey={sectionFeatureKeys[item.title]} />
                              )}
                            </span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </>
            )}
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border">
        {/* Free Plan Badge with Upgrade CTA */}
        {!isAlphaFoundingMember && !isFoundingMember && (
          <div className="mb-3 px-1">
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/50 border border-dashed">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  Free Plan
                </span>
              </div>
              <Button asChild size="sm" variant="outline" className="h-6 text-xs">
                <Link to="/apply">Upgrade</Link>
              </Button>
            </div>
          </div>
        )}
        {/* Founding Member Badge */}
        {(isAlphaFoundingMember || isFoundingMember) && (
          <div className="mb-3 px-1">
            {isAlphaFoundingMember ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30">
                <Crown className="h-4 w-4 text-amber-500" />
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Alpha Founding Member
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-primary/20 to-accent/20 border border-primary/30">
                <Star className="h-4 w-4 text-primary" />
                <span className="text-xs font-semibold text-primary">
                  Founding Member
                </span>
            </div>
          )}
        </div>
        )}
        {/* Super Admin Link */}
        {isSuperAdmin && (
          <div className="mb-3 px-1">
            <Link 
              to="/admin"
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-red-500/20 to-orange-500/20 border border-red-500/30 hover:from-red-500/30 hover:to-orange-500/30 transition-colors"
            >
              <Shield className="h-4 w-4 text-red-500" />
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                Admin Panel
              </span>
            </Link>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate">
              {user?.email}
            </p>
          </div>
          <ThemeToggleButton />
          <Button 
            variant="ghost" 
            size="icon"
            asChild
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <Link to="/account">
              <Settings className="h-4 w-4" />
            </Link>
          </Button>
          <Button 
            variant="ghost" 
            size="icon"
            onClick={signOut}
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
