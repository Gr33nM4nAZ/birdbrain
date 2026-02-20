import { supabase } from '@/integrations/supabase/client';
import { getFarmToday } from '@/lib/farmDateUtils';

/**
 * Get or create an egg collection farm_duty for a farm.
 * Returns the duty ID, or null on failure.
 */
export async function getOrCreateEggCollectionDuty(farmId: string): Promise<string | null> {
  // Try to find an existing egg collection duty
  const { data: existingDuty } = await supabase
    .from('farm_duties')
    .select('id')
    .eq('farm_id', farmId)
    .eq('duty_category', 'egg_collection')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (existingDuty) return existingDuty.id;

  // Also check for duties with "egg" in the name
  const { data: namedDuty } = await supabase
    .from('farm_duties')
    .select('id')
    .eq('farm_id', farmId)
    .ilike('custom_name', '%egg%')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (namedDuty) return namedDuty.id;

  // Get farm owner to create duty
  const { data: farm } = await supabase
    .from('farms')
    .select('owner_user_id')
    .eq('id', farmId)
    .single();

  if (!farm) return null;

  // Create a default egg collection duty
  const { data: newDuty, error } = await supabase
    .from('farm_duties')
    .insert({
      farm_id: farmId,
      custom_name: 'Egg Collection',
      description: 'Collect eggs from nesting boxes',
      duty_category: 'egg_collection',
      is_recurring: true,
      recurrence_pattern: 'daily',
      is_active: true,
      created_by_user_id: farm.owner_user_id,
      point_value: 10,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating egg collection duty:', error);
    return null;
  }

  return newDuty?.id || null;
}

/**
 * Create a duty instance for egg collection at a specific nesting box,
 * and return the new instance ID.
 */
export async function createNestingBoxDutyInstance(
  farmId: string,
  dutyId: string,
  housingId: string,
  nestingBoxId: string,
  userId: string,
  farmTimezone?: string | null
): Promise<string | null> {
  const today = getFarmToday(farmTimezone);

  const { data, error } = await supabase
    .from('duty_instances')
    .insert({
      farm_id: farmId,
      duty_id: dutyId,
      scheduled_for_date: today,
      status: 'in_progress',
      started_at: new Date().toISOString(),
      related_housing_id: housingId,
      related_nesting_box_id: nestingBoxId,
      assigned_to_user_id: userId,
    } as any)
    .select('id')
    .single();

  if (error) {
    console.error('Error creating duty instance:', error);
    return null;
  }

  return data?.id || null;
}
