import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from './useFarm';
import { useAuth } from './useAuth';

type AppRole = 'owner' | 'admin' | 'manager' | 'farm_hand' | 'contractor' | 'recruit' | 'sponsor' | 'customer';

interface FarmUserRole {
  farm_id: string;
  role: AppRole;
  is_active: boolean;
}

interface PermissionContextType {
  currentRole: AppRole | null;
  permissions: string[];
  loading: boolean;
  hasPermission: (permissionKey: string) => boolean;
  hasAnyPermission: (permissionKeys: string[]) => boolean;
  hasAllPermissions: (permissionKeys: string[]) => boolean;
  hasRole: (role: AppRole) => boolean;
  hasAnyRole: (roles: AppRole[]) => boolean;
  isOwnerOrAdmin: boolean;
  isManager: boolean;
  canManageUsers: boolean;
  canManageFinancials: boolean;
  refetch: () => Promise<void>;
}

const PermissionContext = createContext<PermissionContextType | undefined>(undefined);

// Role hierarchy for comparison (higher index = more permissions)
const ROLE_HIERARCHY: AppRole[] = [
  'customer',
  'recruit', 
  'sponsor',
  'contractor',
  'farm_hand',
  'manager',
  'admin',
  'owner'
];

export function PermissionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const [currentRole, setCurrentRole] = useState<AppRole | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPermissions = useCallback(async () => {
    if (!user || !currentFarm) {
      setCurrentRole(null);
      setPermissions([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      // First, get the user's role for this farm
      const { data: farmUserData, error: farmUserError } = await supabase
        .from('farm_users')
        .select('role, is_active')
        .eq('farm_id', currentFarm.id)
        .eq('user_id', user.id)
        .eq('is_active', true)
        .single();

      if (farmUserError) {
        // User might be the farm owner but not in farm_users yet
        // Check if they own the farm
        if (currentFarm.owner_user_id === user.id) {
          setCurrentRole('owner');
          // Fetch all permissions for owner
          const { data: allPermissions } = await supabase
            .from('permissions')
            .select('permission_key');
          
          setPermissions(allPermissions?.map(p => p.permission_key) || []);
        } else {
          setCurrentRole(null);
          setPermissions([]);
        }
        setLoading(false);
        return;
      }

      const role = farmUserData.role as AppRole;
      setCurrentRole(role);

      // Fetch permissions for this role
      const { data: rolePermissions, error: permError } = await supabase
        .from('role_permissions')
        .select(`
          permission_id,
          permissions (
            permission_key
          )
        `)
        .eq('role', role);

      if (permError) {
        console.error('Error fetching permissions:', permError);
        setPermissions([]);
      } else {
        const permKeys = rolePermissions
          ?.map(rp => (rp.permissions as any)?.permission_key)
          .filter(Boolean) || [];
        setPermissions(permKeys);
      }
    } catch (error) {
      console.error('Error in fetchPermissions:', error);
      setCurrentRole(null);
      setPermissions([]);
    }

    setLoading(false);
  }, [user, currentFarm]);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const hasPermission = useCallback((permissionKey: string): boolean => {
    return permissions.includes(permissionKey);
  }, [permissions]);

  const hasAnyPermission = useCallback((permissionKeys: string[]): boolean => {
    return permissionKeys.some(key => permissions.includes(key));
  }, [permissions]);

  const hasAllPermissions = useCallback((permissionKeys: string[]): boolean => {
    return permissionKeys.every(key => permissions.includes(key));
  }, [permissions]);

  const hasRole = useCallback((role: AppRole): boolean => {
    return currentRole === role;
  }, [currentRole]);

  const hasAnyRole = useCallback((roles: AppRole[]): boolean => {
    return currentRole !== null && roles.includes(currentRole);
  }, [currentRole]);

  // Computed convenience properties
  const isOwnerOrAdmin = currentRole === 'owner' || currentRole === 'admin';
  const isManager = currentRole === 'manager' || isOwnerOrAdmin;
  const canManageUsers = hasPermission('farm:manage_users');
  const canManageFinancials = hasPermission('financial:manage');

  return (
    <PermissionContext.Provider value={{
      currentRole,
      permissions,
      loading,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      hasRole,
      hasAnyRole,
      isOwnerOrAdmin,
      isManager,
      canManageUsers,
      canManageFinancials,
      refetch: fetchPermissions,
    }}>
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermissions() {
  const context = useContext(PermissionContext);
  if (context === undefined) {
    throw new Error('usePermissions must be used within a PermissionProvider');
  }
  return context;
}

// Utility hook for permission-gated components
export function useRequirePermission(permissionKey: string): {
  hasAccess: boolean;
  loading: boolean;
} {
  const { hasPermission, loading } = usePermissions();
  return {
    hasAccess: hasPermission(permissionKey),
    loading,
  };
}

// Utility hook for role-gated components
export function useRequireRole(roles: AppRole[]): {
  hasAccess: boolean;
  loading: boolean;
} {
  const { hasAnyRole, loading } = usePermissions();
  return {
    hasAccess: hasAnyRole(roles),
    loading,
  };
}
