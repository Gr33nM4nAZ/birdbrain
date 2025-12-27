import { Link, useLocation } from 'react-router-dom';
import { 
  Home, Bird, Building2, Users, Layers, Box, Egg, 
  LogOut, ChevronDown, Settings
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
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
  SidebarTrigger,
} from '@/components/ui/sidebar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

const mainNavItems = [
  { title: 'Dashboard', url: '/', icon: Home },
  { title: 'Birds', url: '/birds', icon: Bird },
  { title: 'Breeds', url: '/breeds', icon: Layers },
  { title: 'Flocks', url: '/flocks', icon: Users },
  { title: 'Housing', url: '/housing', icon: Building2 },
  { title: 'Nesting Boxes', url: '/nesting-boxes', icon: Egg },
  { title: 'Cartons', url: '/cartons', icon: Box },
];

export function AppSidebar() {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { farms, currentFarm, setCurrentFarm } = useFarm();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <Link to="/" className="flex items-center gap-3">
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

        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs uppercase tracking-wider">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton 
                    asChild 
                    isActive={isActive(item.url)}
                    className="transition-colors"
                  >
                    <Link to={item.url} className="flex items-center gap-3">
                      <item.icon className="h-5 w-5" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate">
              {user?.email}
            </p>
          </div>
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
