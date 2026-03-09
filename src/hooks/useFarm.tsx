import { useState, useEffect, createContext, useContext, ReactNode, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useToast } from '@/hooks/use-toast';

interface Farm {
  id: string;
  owner_user_id: string;
  farm_name: string;
  description: string | null;
  location: string | null;
  timezone: string | null;
  referral_code: string | null;
  referred_by_farm_id: string | null;
  created_at: string;
  updated_at: string;
}

interface FarmContextType {
  farms: Farm[];
  currentFarm: Farm | null;
  setCurrentFarm: (farm: Farm | null) => void;
  defaultFarmId: string | null;
  setDefaultFarm: (farmId: string) => Promise<void>;
  loading: boolean;
  refetch: () => Promise<void>;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

const SELECTED_FARM_KEY = 'birdbrain_selected_farm_id';
const FARMS_CACHE_KEY = 'birdbrain_cached_farms';

function cacheFarms(farms: Farm[]) {
  try {
    localStorage.setItem(FARMS_CACHE_KEY, JSON.stringify(farms));
  } catch { /* ignore */ }
}

function getCachedFarms(): Farm[] {
  try {
    const raw = localStorage.getItem(FARMS_CACHE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function FarmProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();

  // Hydrate from cache immediately
  const cachedFarms = useRef(getCachedFarms());
  const [farms, setFarms] = useState<Farm[]>(cachedFarms.current);
  const [currentFarm, setCurrentFarmState] = useState<Farm | null>(() => {
    const savedId = localStorage.getItem(SELECTED_FARM_KEY);
    if (savedId) {
      const found = cachedFarms.current.find(f => f.id === savedId);
      if (found) return found;
    }
    return cachedFarms.current[0] ?? null;
  });
  const [defaultFarmId, setDefaultFarmId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
  const initializedForUserId = useRef<string | null>(null);

  const setCurrentFarm = useCallback((farm: Farm | null) => {
    setCurrentFarmState(farm);
    if (farm) {
      localStorage.setItem(SELECTED_FARM_KEY, farm.id);
    } else {
      localStorage.removeItem(SELECTED_FARM_KEY);
    }
  }, []);

  const setDefaultFarm = useCallback(async (farmId: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('profiles')
      .update({ default_farm_id: farmId })
      .eq('id', user.id);

    if (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to set default farm',
      });
    } else {
      setDefaultFarmId(farmId);
      toast({
        title: 'Default Farm Set',
        description: 'This farm will be selected automatically on login.',
      });
    }
  }, [user, toast]);

  const fetchFarms = useCallback(async () => {
    if (!user) {
      setFarms([]);
      setCurrentFarmState(null);
      setDefaultFarmId(null);
      localStorage.removeItem(SELECTED_FARM_KEY);
      setLoading(false);
      initializedForUserId.current = null;
      return;
    }

    if (initializedForUserId.current === user.id) {
      return;
    }

    setLoading(true);

    try {
      const [farmsResult, profileResult] = await Promise.all([
        supabase
          .from('farms')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('default_farm_id')
          .eq('id', user.id)
          .maybeSingle(),
      ]);

      if (farmsResult.error) {
        throw farmsResult.error;
      }

      const data = farmsResult.data || [];
      setFarms(data);
      cacheFarms(data);
      
      const userDefaultFarmId = profileResult.data?.default_farm_id;
      setDefaultFarmId(userDefaultFarmId || null);

      const savedFarmId = localStorage.getItem(SELECTED_FARM_KEY);
      const defaultFarm = userDefaultFarmId ? data.find(f => f.id === userDefaultFarmId) : null;
      const savedFarm = savedFarmId ? data.find(f => f.id === savedFarmId) : null;
      
      if (defaultFarm) {
        setCurrentFarm(defaultFarm);
      } else if (savedFarm) {
        setCurrentFarm(savedFarm);
      } else if (data.length > 0) {
        setCurrentFarm(data[0]);
      } else {
        setCurrentFarmState(null);
      }
      
      initializedForUserId.current = user.id;
    } catch (err) {
      // Network error — keep cached data
      console.warn('Failed to fetch farms, using cached data:', err);
      if (cachedFarms.current.length > 0 && farms.length === 0) {
        setFarms(cachedFarms.current);
      }
    }
    setLoading(false);
  }, [user, setCurrentFarm]);

  useEffect(() => {
    fetchFarms();
  }, [fetchFarms]);

  const refetch = useCallback(async () => {
    initializedForUserId.current = null;
    await fetchFarms();
  }, [fetchFarms]);

  return (
    <FarmContext.Provider value={{ farms, currentFarm, setCurrentFarm, defaultFarmId, setDefaultFarm, loading, refetch }}>
      {children}
    </FarmContext.Provider>
  );
}

export function useFarm() {
  const context = useContext(FarmContext);
  if (context === undefined) {
    throw new Error('useFarm must be used within a FarmProvider');
  }
  return context;
}
