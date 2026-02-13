import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';

export interface Carton {
  id: string;
  carton_number: string;
  capacity_eggs: number;
  destination: 'sale' | 'incubation' | 'farm_consumption';
  is_for_incubation?: boolean | null;
  is_for_sale?: boolean | null;
  status: string;
  location_description?: string | null;
  farm_id: string;
  [key: string]: any;
}

interface CreateCartonOptions {
  capacity?: number;
  destination?: 'sale' | 'incubation' | 'farm_consumption';
  location_description?: string;
  packed_by_user_id?: string;
}

export function useCartonManagement(farmId: string | undefined) {
  const { toast } = useToast();
  const [cartons, setCartons] = useState<Carton[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchCartons = useCallback(async (statusFilter?: string[]) => {
    if (!farmId) {
      setCartons([]);
      return [];
    }
    setIsLoading(true);
    try {
      let query = supabase
        .from('cartons')
        .select('*')
        .eq('farm_id', farmId)
        .order('carton_number');

      if (statusFilter && statusFilter.length > 0) {
        query = query.in('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      const mapped = (data || []).map(c => ({
        ...c,
        destination: (c.destination || 'sale') as 'sale' | 'incubation' | 'farm_consumption',
      })) as Carton[];

      setCartons(mapped);
      return mapped;
    } catch (error: any) {
      console.error('Error fetching cartons:', error);
      setCartons([]);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [farmId]);

  // Single implementation: query DB for highest CRT-NNN number
  const generateNextCartonNumber = useCallback(async (): Promise<string> => {
    if (!farmId) return 'CRT-001';

    const { data } = await supabase
      .from('cartons')
      .select('carton_number')
      .eq('farm_id', farmId)
      .order('carton_number', { ascending: false })
      .limit(1);

    if (!data || data.length === 0) return 'CRT-001';

    const match = data[0].carton_number?.match(/CRT-(\d+)/);
    const maxNumber = match ? parseInt(match[1], 10) : 0;
    return `CRT-${String(maxNumber + 1).padStart(3, '0')}`;
  }, [farmId]);

  const createCarton = useCallback(async (options?: CreateCartonOptions): Promise<Carton | null> => {
    if (!farmId) return null;

    const nextNumber = await generateNextCartonNumber();
    const destination = options?.destination || 'sale';

    const { data, error } = await supabase
      .from('cartons')
      .insert({
        farm_id: farmId,
        carton_number: nextNumber,
        capacity_eggs: options?.capacity || 12,
        status: 'open',
        destination,
        is_for_incubation: destination === 'incubation',
        is_for_sale: destination === 'sale',
        location_description: options?.location_description || null,
        packed_by_user_id: options?.packed_by_user_id || null,
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error creating carton', description: error.message });
      return null;
    }

    const newCarton: Carton = {
      ...data,
      destination: (data.destination || 'sale') as 'sale' | 'incubation' | 'farm_consumption',
    };

    setCartons(prev => [...prev, newCarton]);
    toast({ title: `Created ${nextNumber}` });
    return newCarton;
  }, [farmId, generateNextCartonNumber, toast]);

  const reopenCarton = useCallback(async (cartonId: string): Promise<boolean> => {
    const { error } = await supabase
      .from('cartons')
      .update({ status: 'open' })
      .eq('id', cartonId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return false;
    }

    toast({ title: 'Carton reopened' });
    setCartons(prev => prev.map(c => c.id === cartonId ? { ...c, status: 'open' } : c));
    return true;
  }, [toast]);

  const updateDestination = useCallback(async (
    cartonId: string,
    destination: 'sale' | 'incubation' | 'farm_consumption'
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('cartons')
      .update({
        destination,
        is_for_sale: destination === 'sale',
        is_for_incubation: destination === 'incubation',
      })
      .eq('id', cartonId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return false;
    }

    setCartons(prev => prev.map(c =>
      c.id === cartonId
        ? { ...c, destination, is_for_sale: destination === 'sale', is_for_incubation: destination === 'incubation' }
        : c
    ));
    return true;
  }, [toast]);

  return {
    cartons,
    isLoading,
    fetchCartons,
    generateNextCartonNumber,
    createCarton,
    reopenCarton,
    updateDestination,
    setCartons,
  };
}
