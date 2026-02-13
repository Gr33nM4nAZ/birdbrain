import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';
import { useCartonEggs } from './useCartonEggs';

export interface StagedEgg {
  id: string;
  shell_color: string;
  egg_size: string;
  weight_g: number | null;
  nesting_box_id?: string | null;
  nesting_box_name: string | null;
  bird_id?: string | null;
  guessed_farm_breed_id?: string | null;
  guessed_bird_id?: string | null;
  slot_number?: number;
}

interface SaveEggsOptions {
  farmId: string;
  userId: string;
  cartonId: string;
  cartonCapacity: number;
  cartonDestination: 'sale' | 'incubation' | 'farm_consumption';
  dutyInstanceId?: string | null;
  housingId?: string | null;
  nestingBoxId?: string | null;
  collectionLogId?: string | null; // If already created externally
}

interface SaveEggsResult {
  success: boolean;
  savedEggs: any[];
  collectionLogId: string | null;
  cartonFull: boolean;
}

export function useEggCollection(farmId: string | undefined) {
  const { toast } = useToast();
  const { refetch: refetchEggs, getCartonEggs } = useCartonEggs(farmId);

  /**
   * Single gap-finding algorithm: finds the first available slot in a carton.
   * Queries the DB directly to avoid race conditions.
   */
  const findAvailableSlots = useCallback(async (
    cartonId: string,
    capacity: number,
    count: number
  ): Promise<number[]> => {
    const { data: slotData } = await supabase
      .from('eggs')
      .select('carton_slot_number')
      .eq('carton_id', cartonId)
      .not('carton_slot_number', 'is', null);

    const usedSlots = new Set((slotData || []).map(s => s.carton_slot_number));
    const available: number[] = [];

    for (let i = 1; i <= capacity; i++) {
      if (!usedSlots.has(i)) {
        available.push(i);
        if (available.length >= count) break;
      }
    }

    return available;
  }, []);

  /**
   * Find next single empty slot (for immediate saves like CartonCollectionDialog)
   */
  const findNextEmptySlot = useCallback(async (
    cartonId: string,
    capacity: number
  ): Promise<number | null> => {
    const slots = await findAvailableSlots(cartonId, capacity, 1);
    return slots.length > 0 ? slots[0] : null;
  }, [findAvailableSlots]);

  /**
   * Save a single egg immediately (used by CartonCollectionDialog)
   */
  const saveEggImmediate = useCallback(async (
    options: SaveEggsOptions & {
      shellColor: string;
      eggSize?: string;
      weightG?: number | null;
      slotNumber?: number;
    }
  ): Promise<{ success: boolean; egg: any | null; cartonFull: boolean }> => {
    const {
      farmId, userId, cartonId, cartonCapacity, cartonDestination,
      shellColor, eggSize, weightG, slotNumber,
    } = options;

    // Get slot from DB if not provided
    let targetSlot = slotNumber;
    if (!targetSlot) {
      targetSlot = await findNextEmptySlot(cartonId, cartonCapacity) ?? undefined;
    }
    if (!targetSlot) {
      toast({ variant: 'destructive', title: 'Carton full', description: 'No empty slots available' });
      return { success: false, egg: null, cartonFull: true };
    }

    // Verify slot isn't taken (race condition check)
    const { data: existing } = await supabase
      .from('eggs')
      .select('id')
      .eq('carton_id', cartonId)
      .eq('carton_slot_number', targetSlot)
      .eq('status', 'in_carton');

    if (existing && existing.length > 0) {
      toast({ variant: 'destructive', title: 'Slot occupied', description: `Slot ${targetSlot} already has an egg` });
      return { success: false, egg: null, cartonFull: false };
    }

    const { data, error } = await supabase
      .from('eggs')
      .insert({
        farm_id: farmId,
        carton_id: cartonId,
        shell_color: shellColor,
        egg_size: eggSize || 'Large',
        carton_slot_number: targetSlot,
        laid_date: new Date().toISOString().split('T')[0],
        status: cartonDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
        is_for_incubation: cartonDestination === 'incubation',
        weight_g: weightG ?? null,
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return { success: false, egg: null, cartonFull: false };
    }

    await refetchEggs();

    const currentCount = getCartonEggs(cartonId).length + 1;
    const cartonFull = currentCount >= cartonCapacity;

    return { success: true, egg: data, cartonFull };
  }, [findNextEmptySlot, refetchEggs, getCartonEggs, toast]);

  /**
   * Confirm and save a batch of staged eggs (used by EggCollectionMode and EggCollectionDialog)
   */
  const confirmAndSave = useCallback(async (
    stagedEggs: StagedEgg[],
    options: SaveEggsOptions
  ): Promise<SaveEggsResult> => {
    const {
      farmId, userId, cartonId, cartonCapacity, cartonDestination,
      dutyInstanceId, housingId, nestingBoxId,
    } = options;

    if (stagedEggs.length === 0) {
      return { success: false, savedEggs: [], collectionLogId: null, cartonFull: false };
    }

    // Find available slots
    const availableSlots = await findAvailableSlots(cartonId, cartonCapacity, stagedEggs.length);

    if (availableSlots.length < stagedEggs.length) {
      toast({
        variant: 'destructive',
        title: 'Carton is full',
        description: `Only ${availableSlots.length} slots available`,
      });
      return { success: false, savedEggs: [], collectionLogId: null, cartonFull: availableSlots.length === 0 };
    }

    // Create collection log
    let collectionLogId: string | null = options.collectionLogId || null;
    if (!collectionLogId) {
      const { data: collectionLog } = await supabase
        .from('egg_collection_logs')
        .insert({
          farm_id: farmId,
          collected_by_user_id: userId,
          total_eggs_collected: stagedEggs.length,
          related_housing_id: housingId || null,
          related_nesting_box_id: nestingBoxId || null,
          related_duty_instance_id: dutyInstanceId || null,
        })
        .select()
        .single();
      collectionLogId = collectionLog?.id || null;
    }

    // Build egg insert payload - SINGLE consistent format
    const eggsToInsert = stagedEggs.map((staged, idx) => ({
      farm_id: farmId,
      nesting_box_id: staged.nesting_box_id || nestingBoxId || null,
      carton_id: cartonId,
      shell_color: staged.shell_color,
      egg_size: staged.egg_size || 'Large',
      carton_slot_number: availableSlots[idx],
      laid_date: new Date().toISOString().split('T')[0],
      status: cartonDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
      is_for_incubation: cartonDestination === 'incubation',
      weight_g: staged.weight_g ?? null,
      bird_id: staged.bird_id || null,
      guessed_farm_breed_id: staged.guessed_farm_breed_id || null,
      guessed_bird_id: staged.guessed_bird_id || null,
      collection_log_id: collectionLogId,
    }));

    const { data: newEggs, error } = await supabase
      .from('eggs')
      .insert(eggsToInsert)
      .select();

    if (error) {
      throw error; // Let caller handle (e.g., offline fallback)
    }

    // Refresh shared egg data so all UIs sync
    await refetchEggs();

    // Check if carton is now full
    const { data: slotCount } = await supabase
      .from('eggs')
      .select('id', { count: 'exact', head: true })
      .eq('carton_id', cartonId)
      .not('carton_slot_number', 'is', null);

    const cartonFull = (slotCount as any)?.length >= cartonCapacity ||
      (availableSlots.length === stagedEggs.length && availableSlots[availableSlots.length - 1] === cartonCapacity);

    // Mark carton as full if needed
    if (cartonFull) {
      await supabase
        .from('cartons')
        .update({ status: 'full' })
        .eq('id', cartonId);
    }

    return {
      success: true,
      savedEggs: newEggs || [],
      collectionLogId,
      cartonFull,
    };
  }, [findAvailableSlots, refetchEggs, toast]);

  /**
   * Remove an egg by ID
   */
  const removeEgg = useCallback(async (eggId: string): Promise<boolean> => {
    const { error } = await supabase.from('eggs').delete().eq('id', eggId);
    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return false;
    }
    await refetchEggs();
    return true;
  }, [refetchEggs, toast]);

  return {
    findAvailableSlots,
    findNextEmptySlot,
    saveEggImmediate,
    confirmAndSave,
    removeEgg,
    refetchEggs,
    getCartonEggs,
  };
}
