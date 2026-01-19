import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface Egg {
  id: string;
  carton_id: string;
  carton_slot_number: number | null;
  shell_color: string;
  farm_id: string;
  status: string;
  [key: string]: any;
}

export function useCartonEggs(farmId: string | undefined) {
  const [eggs, setEggs] = useState<Egg[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchEggs = useCallback(async () => {
    if (!farmId) {
      setEggs([]);
      return;
    }
    
    setIsLoading(true);
    
    try {
      const { data, error } = await supabase
        .from('eggs')
        .select('*')
        .eq('farm_id', farmId)
        .eq('status', 'in_carton')
        .order('carton_slot_number');
      
      if (error) throw error;
      
      const fetchedEggs = data || [];
      
      // Auto-assign slot numbers to eggs that don't have them
      const eggsByCarton: Record<string, Egg[]> = {};
      fetchedEggs.forEach(egg => {
        if (!eggsByCarton[egg.carton_id]) {
          eggsByCarton[egg.carton_id] = [];
        }
        eggsByCarton[egg.carton_id].push(egg);
      });
      
      const updatedEggs: Egg[] = [];
      
      for (const cartonId of Object.keys(eggsByCarton)) {
        const cartonEggs = eggsByCarton[cartonId];
        const usedSlots = new Set(
          cartonEggs.filter(e => e.carton_slot_number).map(e => e.carton_slot_number)
        );
        let nextSlot = 1;
        
        for (const egg of cartonEggs) {
          if (egg.carton_slot_number) {
            updatedEggs.push(egg);
          } else {
            // Find next available slot
            while (usedSlots.has(nextSlot)) nextSlot++;
            usedSlots.add(nextSlot);
            
            // Update in database
            await supabase.from('eggs')
              .update({ carton_slot_number: nextSlot })
              .eq('id', egg.id);
            
            updatedEggs.push({ ...egg, carton_slot_number: nextSlot });
          }
        }
      }
      
      setEggs(updatedEggs);
    } catch (error) {
      console.error('Error fetching eggs:', error);
      setEggs([]);
    } finally {
      setIsLoading(false);
    }
  }, [farmId]);

  // Auto-fetch on mount and when farmId changes
  useEffect(() => {
    fetchEggs();
  }, [fetchEggs]);

  // Get all eggs for a specific carton
  const getCartonEggs = useCallback((cartonId: string): Egg[] => {
    return eggs.filter(e => e.carton_id === cartonId);
  }, [eggs]);

  // Get count of eggs in a specific carton
  const getCartonCount = useCallback((cartonId: string): number => {
    return eggs.filter(e => e.carton_id === cartonId).length;
  }, [eggs]);

  // Get egg in a specific slot of a carton
  const getEggInSlot = useCallback((cartonId: string, slotNumber: number): Egg | undefined => {
    return eggs.find(e => e.carton_id === cartonId && e.carton_slot_number === slotNumber);
  }, [eggs]);

  // Get all carton counts as a map
  const getCartonCounts = useCallback((): Record<string, number> => {
    const counts: Record<string, number> = {};
    eggs.forEach(egg => {
      counts[egg.carton_id] = (counts[egg.carton_id] || 0) + 1;
    });
    return counts;
  }, [eggs]);

  return {
    eggs,
    isLoading,
    refetch: fetchEggs,
    getCartonEggs,
    getCartonCount,
    getEggInSlot,
    getCartonCounts,
  };
}
