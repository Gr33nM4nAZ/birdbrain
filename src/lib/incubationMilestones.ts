import { supabase } from '@/integrations/supabase/client';
import { addDays, format } from 'date-fns';

/** Default milestones for a 21-day incubation (chicken). */
export const DEFAULT_MILESTONES = [
  { dayOffset: 5,  name: 'Day 5 Candling',  desc: 'First candling – check for fertility and early development', points: 15 },
  { dayOffset: 13, name: 'Day 13 Candling',  desc: 'Second candling – verify continued development, remove clears', points: 15 },
  { dayOffset: 18, name: 'Day 18 Lockdown',  desc: 'Lockdown – increase humidity, stop turning eggs', points: 20 },
  { dayOffset: 21, name: 'Hatch Check',      desc: 'Hatch day – monitor hatching progress', points: 25 },
];

const DEFAULT_INCUBATION_DAYS = 21;

/** Scale milestone day offsets proportionally for non-chicken species. */
export function scaleMilestones(incubationPeriodDays: number) {
  if (!incubationPeriodDays || incubationPeriodDays === DEFAULT_INCUBATION_DAYS) {
    return DEFAULT_MILESTONES;
  }
  const ratio = incubationPeriodDays / DEFAULT_INCUBATION_DAYS;
  return DEFAULT_MILESTONES.map(m => ({
    ...m,
    dayOffset: Math.round(m.dayOffset * ratio),
  }));
}

/**
 * Get or create a farm_duty with category 'incubation' and the given custom name.
 */
async function getOrCreateIncubationDuty(
  farmId: string,
  ownerId: string,
  customName: string,
  description: string,
  points: number
): Promise<string | null> {
  const { data: existing } = await supabase
    .from('farm_duties')
    .select('id')
    .eq('farm_id', farmId)
    .eq('custom_name', customName)
    .eq('duty_category', 'incubation')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (existing) return existing.id;

  const { data: newDuty, error } = await supabase
    .from('farm_duties')
    .insert({
      farm_id: farmId,
      custom_name: customName,
      description,
      duty_category: 'incubation',
      is_recurring: false,
      is_active: true,
      created_by_user_id: ownerId,
      point_value: points,
    } as any)
    .select('id')
    .single();

  if (error) {
    console.error('Error creating incubation duty:', error);
    return null;
  }
  return newDuty?.id || null;
}

/**
 * Pre-create all milestone duty instances for a new incubation batch.
 * Called from IncubationBatches.tsx after batch insert.
 */
export async function createMilestoneDuties(
  farmId: string,
  userId: string,
  batchId: string,
  incubatorId: string,
  startDate: string,
  incubationPeriodDays: number,
  batchName: string
): Promise<void> {
  const milestones = scaleMilestones(incubationPeriodDays);

  for (const milestone of milestones) {
    const milestoneDate = format(addDays(new Date(startDate + 'T00:00:00'), milestone.dayOffset), 'yyyy-MM-dd');
    const noteText = `${milestone.name} for ${batchName}`;

    const dutyId = await getOrCreateIncubationDuty(
      farmId,
      userId,
      `Incubation: ${milestone.name}`,
      milestone.desc,
      milestone.points
    );
    if (!dutyId) continue;

    const { error } = await supabase
      .from('duty_instances')
      .insert({
        farm_id: farmId,
        duty_id: dutyId,
        scheduled_for_date: milestoneDate,
        status: 'pending',
        related_batch_id: batchId,
        related_incubator_id: incubatorId,
        notes: noteText,
      } as any);

    if (error) {
      console.error(`Error creating milestone duty "${milestone.name}":`, error);
    }
  }
}
