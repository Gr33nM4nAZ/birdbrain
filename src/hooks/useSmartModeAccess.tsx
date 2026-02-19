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
  /** Whether user has a paid Smart Mode subscription via Stripe */
  hasSmartModeSubscription: boolean;
  /** Subscription end date (ISO string) */
  subscriptionEnd: string | null;
  /** Start Stripe checkout for Smart Mode Unlimited */
  startCheckout: () => Promise<void>;
  /** Open Stripe customer portal for managing subscription */
  openCustomerPortal: () => Promise<void>;
  /** Whether a checkout/portal action is in progress */
  actionLoading: boolean;
}

export function useSmartModeAccess(): UseSmartModeAccessReturn {
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const { isFoundingMember, isAlphaFoundingMember } = useSubscription();
  const [usedThisMonth, setUsedThisMonth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasSmartModeSubscription, setHasSmartModeSubscription] = useState(false);
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Founding/Alpha = unlimited, Stripe sub = unlimited, Free = 10/month
  const isUnlimited = isFoundingMember || isAlphaFoundingMember || hasSmartModeSubscription;
  const monthlyLimit = isUnlimited ? null : FREE_TIER_MONTHLY_LIMIT;
  const remaining = monthlyLimit !== null ? Math.max(0, monthlyLimit - usedThisMonth) : null;
  const hasRemainingCommands = isUnlimited || (remaining !== null && remaining > 0);
  const canUseSmartMode = true; // Everyone can use Smart Mode (Free gets 10/mo)

  // Check Stripe subscription status
  const checkSubscription = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase.functions.invoke('check-smart-mode-subscription');
      if (error) {
        console.error('[SmartModeAccess] Subscription check error:', error);
        return;
      }
      setHasSmartModeSubscription(data?.subscribed === true);
      setSubscriptionEnd(data?.subscription_end ?? null);
    } catch (err) {
      console.error('[SmartModeAccess] Subscription check failed:', err);
    }
  }, [user?.id]);

  const fetchUsage = useCallback(async () => {
    if (!user?.id || !currentFarm?.id) {
      setUsedThisMonth(0);
      setLoading(false);
      return;
    }

    try {
      const monthKey = new Date().toISOString().slice(0, 7);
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
    checkSubscription();
  }, [fetchUsage, checkSubscription]);

  const consumeCommand = useCallback(async (): Promise<boolean> => {
    if (!user?.id || !currentFarm?.id) return false;
    if (isUnlimited) return true;
    if (monthlyLimit !== null && usedThisMonth >= monthlyLimit) return false;

    try {
      const { data, error } = await supabase.rpc('increment_smart_mode_usage', {
        _farm_id: currentFarm.id,
      });
      if (error) throw error;
      const newCount = data as number;
      setUsedThisMonth(newCount);
      if (monthlyLimit !== null && newCount > monthlyLimit) return false;
      return true;
    } catch (err) {
      console.error('[SmartModeAccess] Error incrementing usage:', err);
      return false;
    }
  }, [user?.id, currentFarm?.id, isUnlimited, monthlyLimit, usedThisMonth]);

  const startCheckout = useCallback(async () => {
    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-smart-mode-checkout');
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, '_blank');
      } else if (data?.error) {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error('[SmartModeAccess] Checkout error:', err);
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, []);

  const openCustomerPortal = useCallback(async () => {
    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-customer-portal');
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, '_blank');
      } else if (data?.error) {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error('[SmartModeAccess] Portal error:', err);
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, []);

  return {
    canUseSmartMode,
    hasRemainingCommands,
    usedThisMonth,
    monthlyLimit,
    remaining,
    consumeCommand,
    loading,
    refetch: fetchUsage,
    hasSmartModeSubscription,
    subscriptionEnd,
    startCheckout,
    openCustomerPortal,
    actionLoading,
  };
}
