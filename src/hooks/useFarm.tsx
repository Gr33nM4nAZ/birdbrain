import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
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

export function FarmProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [currentFarm, setCurrentFarm] = useState<Farm | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchFarms = async () => {
    if (!user) {
      setFarms([]);
      setCurrentFarm(null);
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
      setCurrentFarm(null);
    } else {
      setFarms(data || []);
      // Auto-select first farm if none selected or current farm is no longer in list
      if (data && data.length > 0) {
        if (!currentFarm || !data.some(f => f.id === currentFarm.id)) {
          setCurrentFarm(data[0]);
        }
      } else {
        setCurrentFarm(null);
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
