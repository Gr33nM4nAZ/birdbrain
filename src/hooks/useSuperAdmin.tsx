import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export function useSuperAdmin() {
  const { user } = useAuth();
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkSuperAdmin = useCallback(async () => {
    if (!user) {
      setIsSuperAdmin(false);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .rpc('is_super_admin', { _user_id: user.id });

      if (error) {
        console.error('Error checking super admin status:', error);
        setIsSuperAdmin(false);
      } else {
        setIsSuperAdmin(data === true);
      }
    } catch (err) {
      console.error('Error in checkSuperAdmin:', err);
      setIsSuperAdmin(false);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    checkSuperAdmin();
  }, [checkSuperAdmin]);

  return {
    isSuperAdmin,
    loading,
    refetch: checkSuperAdmin,
  };
}
