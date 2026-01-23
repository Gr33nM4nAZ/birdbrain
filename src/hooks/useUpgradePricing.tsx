import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface UpgradePricing {
  id: string;
  feature_key: string;
  feature_name: string;
  monthly_price: string;
  yearly_price: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  credit_cost: number;
}

interface UpgradePricingContextType {
  pricing: UpgradePricing[];
  loading: boolean;
  getPricing: (featureKey: string) => { monthly: string; yearly: string; credits: number } | undefined;
  getFeatureName: (featureKey: string) => string;
  getCreditCost: (featureKey: string) => number;
  refetch: () => Promise<void>;
}

const UpgradePricingContext = createContext<UpgradePricingContextType | undefined>(undefined);

export function UpgradePricingProvider({ children }: { children: ReactNode }) {
  const [pricing, setPricing] = useState<UpgradePricing[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPricing = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('upgrade_pricing')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;
      setPricing((data as UpgradePricing[]) || []);
    } catch (error) {
      console.error('Error fetching upgrade pricing:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPricing();
  }, [fetchPricing]);

  const getPricing = useCallback((featureKey: string) => {
    const item = pricing.find(p => p.feature_key === featureKey);
    if (!item) return undefined;
    return { monthly: item.monthly_price, yearly: item.yearly_price, credits: item.credit_cost };
  }, [pricing]);

  const getCreditCost = useCallback((featureKey: string) => {
    const item = pricing.find(p => p.feature_key === featureKey);
    return item?.credit_cost || 0;
  }, [pricing]);

  const getFeatureName = useCallback((featureKey: string) => {
    const item = pricing.find(p => p.feature_key === featureKey);
    return item?.feature_name || featureKey;
  }, [pricing]);

  return (
    <UpgradePricingContext.Provider value={{ pricing, loading, getPricing, getFeatureName, getCreditCost, refetch: fetchPricing }}>
      {children}
    </UpgradePricingContext.Provider>
  );
}

export function useUpgradePricing() {
  const context = useContext(UpgradePricingContext);
  if (context === undefined) {
    throw new Error('useUpgradePricing must be used within an UpgradePricingProvider');
  }
  return context;
}

// Feature keys for type safety
export const FEATURE_KEYS = {
  birds: 'birds',
  breeds: 'breeds',
  housing: 'housing',
  flocks: 'flocks',
  teamMembers: 'team_members',
  duties: 'duties',
  incubation: 'incubation',
  brooders: 'brooders',
  nestingBoxes: 'nesting_boxes',
  cartons: 'cartons',
  sales: 'sales',
  expenses: 'expenses',
} as const;

export type FeatureKey = typeof FEATURE_KEYS[keyof typeof FEATURE_KEYS];
