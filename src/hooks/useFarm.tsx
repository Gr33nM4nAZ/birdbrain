import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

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
  loading: boolean;
  refetch: () => Promise<void>;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

const SELECTED_FARM_KEY = 'birdbrain_selected_farm_id';

export function FarmProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [currentFarm, setCurrentFarmState] = useState<Farm | null>(null);
  const [loading, setLoading] = useState(true);

  // Wrapper to persist farm selection
  const setCurrentFarm = useCallback((farm: Farm | null) => {
    setCurrentFarmState(farm);
    if (farm) {
      localStorage.setItem(SELECTED_FARM_KEY, farm.id);
    } else {
      localStorage.removeItem(SELECTED_FARM_KEY);
    }
  }, []);

  const fetchFarms = async () => {
    if (!user) {
      setFarms([]);
      setCurrentFarmState(null);
      localStorage.removeItem(SELECTED_FARM_KEY);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from('farms')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching farms:', error);
      setFarms([]);
      setCurrentFarmState(null);
    } else {
      setFarms(data || []);
      
      // Try to restore previously selected farm from localStorage
      const savedFarmId = localStorage.getItem(SELECTED_FARM_KEY);
      const savedFarm = savedFarmId ? data?.find(f => f.id === savedFarmId) : null;
      
      if (savedFarm) {
        // Restore the saved farm selection
        setCurrentFarmState(savedFarm);
      } else if (data && data.length > 0) {
        // Fallback: auto-select first farm if no saved selection or saved farm not found
        if (!currentFarm || !data.some(f => f.id === currentFarm.id)) {
          setCurrentFarm(data[0]);
        }
      } else {
        setCurrentFarmState(null);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchFarms();
  }, [user]);

  return (
    <FarmContext.Provider value={{ farms, currentFarm, setCurrentFarm, loading, refetch: fetchFarms }}>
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
