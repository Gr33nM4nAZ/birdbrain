import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useFarm } from './useFarm';

interface SubscriptionPlan {
  id: string;
  plan_name: string;
  max_birds: number | null;
  max_farms: number | null;
  max_breeds: number | null;
  max_housing: number | null;
  max_team_members: number | null;
  max_profile_media: number | null;
  max_hosted_videos_per_bird: number | null;
  max_scheduled_duties_per_week: number | null;
  price_monthly: number;
  features: Record<string, boolean> | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

interface UserSubscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: string;
  start_date: string;
  end_date: string | null;
  trial_ends_at: string | null;
  payment_status: string | null;
  plan: SubscriptionPlan;
}

interface UnlockedFeature {
  moduleKey: string;
  limitBonus: number;
}

interface SubscriptionContextType {
  subscription: UserSubscription | null;
  plan: SubscriptionPlan | null;
  allPlans: SubscriptionPlan[];
  loading: boolean;
  isFreeTier: boolean;
  isPaid: boolean;
  isTrialing: boolean;
  isFoundingMember: boolean;
  isAlphaFoundingMember: boolean;
  unlockedFeatures: string[];
  canAddMoreBirds: (currentCount: number) => boolean;
  canAddMoreFarms: (currentCount: number) => boolean;
  canAddMoreBreeds: (currentCount: number) => boolean;
  canAddMoreHousing: (currentCount: number) => boolean;
  canAddMoreTeamMembers: (currentCount: number) => boolean;
  canAddMoreMedia: (currentCount: number) => boolean;
  hasFeature: (featureKey: string) => boolean;
  hasUnlockedFeature: (featureKey: string) => boolean;
  canUseDuties: boolean;
  canUseIncubation: boolean;
  maxScheduledDutiesPerWeek: number | null;
  canScheduleMoreDuties: (currentWeekCount: number) => boolean;
  refetch: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [allPlans, setAllPlans] = useState<SubscriptionPlan[]>([]);
  const [unlockedFeaturesData, setUnlockedFeaturesData] = useState<UnlockedFeature[]>([]);
  const [unlockedFeatures, setUnlockedFeatures] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSubscription = useCallback(async () => {
    if (!user) {
      setSubscription(null);
      setUnlockedFeatures([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      // Fetch all available plans
      const { data: plansData } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('price_monthly', { ascending: true });

      setAllPlans((plansData || []) as SubscriptionPlan[]);

      // Fetch user's current subscription
      const { data: subData, error: subError } = await supabase
        .from('user_subscriptions')
        .select(`
          id,
          user_id,
          plan_id,
          status,
          start_date,
          end_date,
          trial_ends_at,
          payment_status,
          created_at,
          plan:subscription_plans(*)
        `)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (subError) {
        // No subscription found - user is on free tier by default
        // Auto-assign free plan if available
        const freePlan = plansData?.find(p => p.plan_name === 'Free');
        if (freePlan) {
          setSubscription({
            id: 'default',
            user_id: user.id,
            plan_id: freePlan.id,
            status: 'active',
            start_date: new Date().toISOString().split('T')[0],
            end_date: null,
            trial_ends_at: null,
            payment_status: null,
            plan: freePlan as SubscriptionPlan,
          });
        } else {
          setSubscription(null);
        }
      } else {
        setSubscription(subData as UserSubscription);
      }

      // Fetch credit-unlocked features for the current farm with limit bonuses
      if (currentFarm?.id) {
        const { data: farmFeatures } = await supabase
          .from('farm_features')
          .select(`
            is_active,
            feature_modules!inner(module_key, limit_bonus)
          `)
          .eq('farm_id', currentFarm.id)
          .eq('is_active', true);

        if (farmFeatures) {
          const featuresWithBonuses = farmFeatures
            .map((f: any) => ({
              moduleKey: f.feature_modules?.module_key,
              limitBonus: f.feature_modules?.limit_bonus || 0,
            }))
            .filter((f: UnlockedFeature) => f.moduleKey);
          setUnlockedFeaturesData(featuresWithBonuses);
          setUnlockedFeatures(featuresWithBonuses.map((f: UnlockedFeature) => f.moduleKey));
        } else {
          setUnlockedFeaturesData([]);
          setUnlockedFeatures([]);
        }
      } else {
        setUnlockedFeaturesData([]);
        setUnlockedFeatures([]);
      }
    } catch (error) {
      console.error('Error fetching subscription:', error);
      setSubscription(null);
      setUnlockedFeatures([]);
    }

    setLoading(false);
  }, [user, currentFarm?.id]);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const plan = subscription?.plan || null;

  const isAlphaFoundingMember = plan?.plan_name === 'Alpha Founding Member';
  const isFoundingMember = plan?.plan_name === 'Founding Member';
  const isFreeTier = plan?.plan_name === 'Free' || (plan?.price_monthly === 0 && !isFoundingMember && !isAlphaFoundingMember);
  const isPaid = !isFreeTier && plan !== null && !isFoundingMember && !isAlphaFoundingMember;
  const isTrialing = subscription?.trial_ends_at 
    ? new Date(subscription.trial_ends_at) > new Date() 
    : false;

  // Helper to get limit bonus for a feature key
  const getLimitBonus = useCallback((featureKey: string): number => {
    const feature = unlockedFeaturesData.find(f => f.moduleKey === featureKey);
    return feature?.limitBonus || 0;
  }, [unlockedFeaturesData]);

  const canAddMoreBirds = useCallback((currentCount: number): boolean => {
    if (!plan?.max_birds) return true; // null = unlimited
    const bonus = getLimitBonus('birds');
    return currentCount < (plan.max_birds + bonus);
  }, [plan, getLimitBonus]);

  const canAddMoreFarms = useCallback((currentCount: number): boolean => {
    if (!plan?.max_farms) return true; // null = unlimited
    return currentCount < plan.max_farms; // No bonus for farms
  }, [plan]);

  const canAddMoreBreeds = useCallback((currentCount: number): boolean => {
    if (!plan?.max_breeds) return true; // null = unlimited
    const bonus = getLimitBonus('breeds');
    return currentCount < (plan.max_breeds + bonus);
  }, [plan, getLimitBonus]);

  const canAddMoreHousing = useCallback((currentCount: number): boolean => {
    if (!plan?.max_housing) return true; // null = unlimited
    const bonus = getLimitBonus('housing');
    return currentCount < (plan.max_housing + bonus);
  }, [plan, getLimitBonus]);

  const canAddMoreTeamMembers = useCallback((currentCount: number): boolean => {
    if (!plan?.max_team_members) return true; // null = unlimited
    const bonus = getLimitBonus('team_members');
    return currentCount < (plan.max_team_members + bonus);
  }, [plan, getLimitBonus]);

  const canAddMoreMedia = useCallback((currentCount: number): boolean => {
    if (!plan?.max_profile_media) return true; // null = unlimited
    return currentCount < plan.max_profile_media; // No bonus for media
  }, [plan]);

  const hasFeature = useCallback((featureKey: string): boolean => {
    if (!plan?.features) return false;
    return plan.features[featureKey] === true;
  }, [plan]);

  // Check if a feature was unlocked via credits
  const hasUnlockedFeature = useCallback((featureKey: string): boolean => {
    return unlockedFeatures.includes(featureKey);
  }, [unlockedFeatures]);

  // Convenience flags for commonly checked features
  // Now also checks credit-unlocked features
  // Duties are now enabled for all users (Free tier has 14/week limit)
  const canUseDuties = true;
  const canUseIncubation = hasFeature('incubation_enabled') || hasUnlockedFeature('incubation') || isFoundingMember || isAlphaFoundingMember;

  // Duty scheduling limit
  const maxScheduledDutiesPerWeek = plan?.max_scheduled_duties_per_week ?? null;
  
  const canScheduleMoreDuties = useCallback((currentWeekCount: number): boolean => {
    // Founding members and paid users have unlimited
    if (isFoundingMember || isAlphaFoundingMember || !isFreeTier) return true;
    // Free tier has a limit
    if (maxScheduledDutiesPerWeek === null) return true;
    return currentWeekCount < maxScheduledDutiesPerWeek;
  }, [isFoundingMember, isAlphaFoundingMember, isFreeTier, maxScheduledDutiesPerWeek]);

  return (
    <SubscriptionContext.Provider value={{
      subscription,
      plan,
      allPlans,
      loading,
      isFreeTier,
      isPaid,
      isTrialing,
      isFoundingMember,
      isAlphaFoundingMember,
      unlockedFeatures,
      canAddMoreBirds,
      canAddMoreFarms,
      canAddMoreBreeds,
      canAddMoreHousing,
      canAddMoreTeamMembers,
      canAddMoreMedia,
      hasFeature,
      hasUnlockedFeature,
      canUseDuties,
      canUseIncubation,
      maxScheduledDutiesPerWeek,
      canScheduleMoreDuties,
      refetch: fetchSubscription,
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
}
