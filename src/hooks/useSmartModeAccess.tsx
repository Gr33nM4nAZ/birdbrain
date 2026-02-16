import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';

const FREE_TIER_MONTHLY_LIMIT = 10;

interface UseSmartModeAccessReturn {
  /** Whether Smart Mode is available at all for this user */
  canUseSmartMode: boolean;
  /** Whether the user has remaining commands this month */
  hasRemainingCommands: boolean;
  /** Number of commands used this month */
  usedThisMonth: number;
  /** Monthly limit (null = unlimited) */
  monthlyLimit: number | null;
  /** Commands remaining (null = unlimited) */
  remaining: number | null;
  /** Consume one Smart Mode command. Returns false if over limit. */
  consumeCommand: () => Promise<boolean>;
  /** Loading state */
  loading: boolean;
  /** Refetch usage data */
  refetch: () => Promise<void>;
}

export function useSmartModeAccess(): UseSmartModeAccessReturn {
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const { isFoundingMember, isAlphaFoundingMember, isFreeTier } = useSubscription();
  const [usedThisMonth, setUsedThisMonth] = useState(0);
  const [loading, setLoading] = useState(true);

  // Founding/Alpha = unlimited, Free = 10/month
  // Future: paid $3/mo plan = unlimited
  const isUnlimited = isFoundingMember || isAlphaFoundingMember;
  const monthlyLimit = isUnlimited ? null : FREE_TIER_MONTHLY_LIMIT;
  const remaining = monthlyLimit !== null ? Math.max(0, monthlyLimit - usedThisMonth) : null;
  const hasRemainingCommands = isUnlimited || (remaining !== null && remaining > 0);
  const canUseSmartMode = true; // Everyone can use Smart Mode (Free gets 10/mo)

  const fetchUsage = useCallback(async () => {
    if (!user?.id || !currentFarm?.id) {
      setUsedThisMonth(0);
      setLoading(false);
      return;
    }

    try {
      const monthKey = new Date().toISOString().slice(0, 7); // '2026-02'
      const { data, error } = await supabase
        .from('smart_mode_usage')
        .select('usage_count')
        .eq('user_id', user.id)
        .eq('farm_id', currentFarm.id)
        .eq('month_key', monthKey)
        .maybeSingle();

      if (error) throw error;
      setUsedThisMonth(data?.usage_count ?? 0);
    } catch (err) {
      console.error('[SmartModeAccess] Error fetching usage:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, currentFarm?.id]);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const consumeCommand = useCallback(async (): Promise<boolean> => {
    if (!user?.id || !currentFarm?.id) return false;

    // Unlimited users always pass
    if (isUnlimited) return true;

    // Check limit before calling
    if (monthlyLimit !== null && usedThisMonth >= monthlyLimit) return false;

    try {
      const { data, error } = await supabase.rpc('increment_smart_mode_usage', {
        _farm_id: currentFarm.id,
      });

      if (error) throw error;

      const newCount = data as number;
      setUsedThisMonth(newCount);

      // Check if the increment pushed us over (race condition safety)
      if (monthlyLimit !== null && newCount > monthlyLimit) {
        return false;
      }

      return true;
    } catch (err) {
      console.error('[SmartModeAccess] Error incrementing usage:', err);
      return false;
    }
  }, [user?.id, currentFarm?.id, isUnlimited, monthlyLimit, usedThisMonth]);

  return {
    canUseSmartMode,
    hasRemainingCommands,
    usedThisMonth,
    monthlyLimit,
    remaining,
    consumeCommand,
    loading,
    refetch: fetchUsage,
  };
}
