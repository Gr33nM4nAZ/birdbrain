import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';

interface CreditTransaction {
  id: string;
  amount: number;
  reason: string;
  created_at: string;
}

interface UseUserCreditsReturn {
  balance: number;
  loading: boolean;
  transactions: CreditTransaction[];
  spendCredits: (amount: number, reason: string) => Promise<boolean>;
  refetch: () => Promise<void>;
}

export function useUserCredits(): UseUserCreditsReturn {
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCredits = useCallback(async () => {
    if (!user?.id || !currentFarm?.id) {
      setBalance(0);
      setTransactions([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_credits')
        .select('id, amount, reason, created_at')
        .eq('user_id', user.id)
        .eq('farm_id', currentFarm.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const creditData = data || [];
      const total = creditData.reduce((sum, t) => sum + t.amount, 0);
      
      setBalance(total);
      setTransactions(creditData);
    } catch (error) {
      console.error('Error fetching credits:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id, currentFarm?.id]);

  useEffect(() => {
    fetchCredits();
  }, [fetchCredits]);

  const spendCredits = useCallback(async (amount: number, reason: string): Promise<boolean> => {
    if (!user?.id || !currentFarm?.id) return false;
    if (balance < amount) return false;

    try {
      const { error } = await supabase
        .from('user_credits')
        .insert({
          user_id: user.id,
          farm_id: currentFarm.id,
          amount: -amount, // Negative for spending
          reason: `Spent: ${reason}`
        });

      if (error) throw error;

      // Refetch to update balance
      await fetchCredits();
      return true;
    } catch (error) {
      console.error('Error spending credits:', error);
      return false;
    }
  }, [user?.id, currentFarm?.id, balance, fetchCredits]);

  return {
    balance,
    loading,
    transactions,
    spendCredits,
    refetch: fetchCredits
  };
}
