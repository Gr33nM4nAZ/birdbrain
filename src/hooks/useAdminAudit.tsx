import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useCallback } from 'react';

export type AdminActionType = 
  | 'VIEW_ADMIN_DASHBOARD'
  | 'VIEW_ALL_FARMS'
  | 'VIEW_ALL_USERS'
  | 'VIEW_USER_DETAIL'
  | 'VIEW_FARM_DETAIL'
  | 'MODIFY_SUPER_ADMIN'
  | 'UPDATE_REFERRAL_CONFIG'
  | 'MANAGE_APPLICATIONS'
  | 'MANAGE_BREEDS'
  | 'MANAGE_TIPS'
  | 'MANAGE_PRICING'
  | 'VIEW_AUDIT_LOG';

interface LogOptions {
  targetId?: string;
  targetType?: 'user' | 'farm' | 'breed' | 'tip' | 'application' | 'config';
  reason?: string;
  metadata?: Record<string, unknown>;
}

export function useAdminAudit() {
  const { user } = useAuth();

  const logAction = useCallback(async (
    actionType: AdminActionType,
    options?: LogOptions
  ) => {
    if (!user) return;

    try {
      const { error } = await supabase.from('admin_access_logs').insert([{
        admin_user_id: user.id,
        action_type: actionType,
        target_id: options?.targetId || null,
        target_type: options?.targetType || null,
        reason: options?.reason || null,
        metadata: options?.metadata ? JSON.parse(JSON.stringify(options.metadata)) : null,
      }]);
      
      if (error) {
        console.error('Failed to log admin action:', error);
      }
    } catch (error) {
      console.error('Failed to log admin action:', error);
    }
  }, [user]);

  return { logAction };
}
