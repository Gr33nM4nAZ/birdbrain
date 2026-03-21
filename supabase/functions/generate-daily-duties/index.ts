import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Returns "today" as YYYY-MM-DD in the given IANA timezone.
 * Falls back to America/New_York if not provided.
 */
function getFarmToday(timezone: string | null): string {
  const tz = timezone || 'America/New_York';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Returns the current hour (0-23) in the given IANA timezone.
 */
function getFarmLocalHour(timezone: string | null): number {
  const tz = timezone || 'America/New_York';
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hour12: false,
  });
  return parseInt(formatter.format(new Date()), 10);
}

/**
 * The target hour (in farm-local time) at which daily duties should be generated.
 */
const TARGET_LOCAL_HOUR = 5;

/**
 * Add days to a YYYY-MM-DD date string and return YYYY-MM-DD.
 */
function addDaysToDate(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch ALL farms with their timezones so we can filter to only those
    // where the local hour is currently the target hour (5 AM).
    const { data: allFarms } = await supabase
      .from('farms')
      .select('id, timezone');

    const eligibleFarmIds = new Set<string>();
    for (const farm of (allFarms || [])) {
      const tz = farm.timezone || 'America/New_York';
      const localHour = getFarmLocalHour(tz);
      if (localHour === TARGET_LOCAL_HOUR) {
        eligibleFarmIds.add(farm.id);
      }
    }

    console.log(`Eligible farms (local hour = ${TARGET_LOCAL_HOUR}): ${eligibleFarmIds.size} of ${allFarms?.length || 0}`);

    if (eligibleFarmIds.size === 0) {
      return new Response(
        JSON.stringify({ message: 'No farms at target local hour yet', created: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let totalCreated = 0;

    // PART 1: Feed/Water Station Duties
    totalCreated += await generateStationDuties(supabase, eligibleFarmIds);

    // PART 2: Nesting Box Egg Collection Duties
    totalCreated += await generateNestingBoxDuties(supabase, eligibleFarmIds);

    // PART 3: Incubation Milestone Duties
    totalCreated += await generateIncubationMilestoneDuties(supabase, eligibleFarmIds);

    // PART 4: Daily Humidity & Temp Check Duties
    totalCreated += await generateHumidityCheckDuties(supabase, eligibleFarmIds);

    console.log(`Total duties created: ${totalCreated}`);

    return new Response(
      JSON.stringify({ message: 'Daily duties generated successfully', created: totalCreated }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error generating daily duties:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

// ─── Helper: get or create a farm duty by category ───

const farmDutyCache: Record<string, Record<string, string>> = {};

async function getOrCreateFarmDuty(
  supabase: any,
  farmId: string,
  category: 'daily' | 'egg_collection' | 'incubation',
  customName?: string,
  description?: string,
  points?: number
): Promise<string | null> {
  const cacheKey = customName ? `${category}:${customName}` : category;
  if (farmDutyCache[farmId]?.[cacheKey]) return farmDutyCache[farmId][cacheKey];

  // If we have a custom name, look for exact match first
  if (customName) {
    const { data: exact } = await supabase
      .from('farm_duties')
      .select('id')
      .eq('farm_id', farmId)
      .eq('custom_name', customName)
      .eq('duty_category', category)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (exact) {
      farmDutyCache[farmId] = { ...farmDutyCache[farmId], [cacheKey]: exact.id };
      return exact.id;
    }
  } else {
    // Original lookup logic for daily/egg_collection
    const ilike = category === 'daily' ? '%feed%water%' : '%egg%';
    const { data: exact } = await supabase
      .from('farm_duties')
      .select('id')
      .eq('farm_id', farmId)
      .eq('duty_category', category)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (exact) {
      farmDutyCache[farmId] = { ...farmDutyCache[farmId], [cacheKey]: exact.id };
      return exact.id;
    }

    const { data: named } = await supabase
      .from('farm_duties')
      .select('id')
      .eq('farm_id', farmId)
      .ilike('custom_name', ilike)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (named) {
      farmDutyCache[farmId] = { ...farmDutyCache[farmId], [cacheKey]: named.id };
      return named.id;
    }

    if (category === 'daily') {
      const { data: anyDaily } = await supabase
        .from('farm_duties')
        .select('id')
        .eq('farm_id', farmId)
        .eq('duty_category', 'daily')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();
      if (anyDaily) {
        farmDutyCache[farmId] = { ...farmDutyCache[farmId], [cacheKey]: anyDaily.id };
        return anyDaily.id;
      }
    }
  }

  // Create new duty
  const { data: farm } = await supabase
    .from('farms')
    .select('owner_user_id')
    .eq('id', farmId)
    .single();

  if (!farm) {
    console.error(`Farm not found: ${farmId}`);
    return null;
  }

  const name = customName || (category === 'daily' ? 'Daily Feed & Water' : 'Egg Collection');
  const desc = description || (category === 'daily'
    ? 'Check and refill feed and water stations'
    : 'Collect eggs from nesting boxes');
  const pts = points ?? (category === 'daily' ? 5 : 10);

  const { data: newDuty, error } = await supabase
    .from('farm_duties')
    .insert({
      farm_id: farmId,
      custom_name: name,
      description: desc,
      duty_category: category,
      is_recurring: true,
      recurrence_pattern: 'daily',
      is_active: true,
      created_by_user_id: farm.owner_user_id,
      point_value: pts,
    })
    .select('id')
    .single();

  if (error) {
    console.error(`Error creating farm duty for ${farmId}:`, error);
    return null;
  }

  farmDutyCache[farmId] = { ...farmDutyCache[farmId], [cacheKey]: newDuty.id };
  return newDuty.id;
}

// ─── Helper: Get farm timezones in bulk ───

async function getFarmTimezones(supabase: any, farmIds: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(farmIds)];
  if (unique.length === 0) return {};

  const { data: farms } = await supabase
    .from('farms')
    .select('id, timezone')
    .in('id', unique);

  const map: Record<string, string> = {};
  for (const f of (farms || [])) {
    map[f.id] = f.timezone || 'America/New_York';
  }
  return map;
}

// ─── PART 1: Station duties (per-farm timezone) ───

async function generateStationDuties(supabase: any, eligibleFarmIds: Set<string>): Promise<number> {
  const { data: allStations, error: stationsError } = await supabase
    .from('feed_water_stations')
    .select(`id, farm_id, name, station_type, housing_id, station_duty_assignments(assigned_user_id)`);

  if (stationsError) { console.error('Error fetching stations:', stationsError); throw stationsError; }
  const stations = (allStations || []).filter((s: any) => eligibleFarmIds.has(s.farm_id));
  if (stations.length === 0) { console.log('No eligible stations found'); return 0; }

  console.log(`Found ${stations.length} stations`);

  const farmIds = stations.map((s: any) => s.farm_id);
  const farmTimezones = await getFarmTimezones(supabase, farmIds);

  const stationsByFarm: Record<string, any[]> = {};
  for (const station of stations) {
    if (!stationsByFarm[station.farm_id]) stationsByFarm[station.farm_id] = [];
    stationsByFarm[station.farm_id].push(station);
  }

  let totalCreated = 0;

  for (const [farmId, farmStations] of Object.entries(stationsByFarm)) {
    const today = getFarmToday(farmTimezones[farmId] || null);
    console.log(`Farm ${farmId}: timezone=${farmTimezones[farmId]}, today=${today}`);

    const { data: existingDuties } = await supabase
      .from('duty_instances')
      .select('related_station_id')
      .eq('farm_id', farmId)
      .eq('scheduled_for_date', today)
      .not('related_station_id', 'is', null);

    const existingStationIds = new Set(existingDuties?.map((d: any) => d.related_station_id) || []);

    const dutiesToCreate: any[] = [];
    for (const station of farmStations) {
      if (existingStationIds.has(station.id)) continue;
      const dutyId = await getOrCreateFarmDuty(supabase, farmId, 'daily');
      if (!dutyId) continue;

      const assignments = station.station_duty_assignments as { assigned_user_id: string | null }[] | null;
      const assignedUserId = assignments?.[0]?.assigned_user_id || null;

      dutiesToCreate.push({
        farm_id: farmId,
        duty_id: dutyId,
        scheduled_for_date: today,
        status: 'pending',
        related_station_id: station.id,
        related_housing_id: station.housing_id,
        assigned_to_user_id: assignedUserId,
        notes: `Auto-generated for ${station.name} (${station.station_type})`,
      });
    }

    if (dutiesToCreate.length > 0) {
      const { data: created, error: insertError } = await supabase
        .from('duty_instances')
        .insert(dutiesToCreate)
        .select('id');

      if (insertError) { console.error(`Error creating station duties for farm ${farmId}:`, insertError); throw insertError; }
      totalCreated += created?.length || 0;
    }
  }

  console.log(`Created ${totalCreated} station duty instances`);
  return totalCreated;
}

// ─── PART 2: Nesting box duties (per-farm timezone) ───

async function generateNestingBoxDuties(supabase: any, eligibleFarmIds: Set<string>): Promise<number> {
  const { data: allAssignments, error: assignError } = await supabase
    .from('nesting_box_duty_assignments')
    .select(`id, nesting_box_id, farm_id, assigned_user_id, is_active`)
    .eq('is_active', true)
    .not('assigned_user_id', 'is', null);

  if (assignError) { console.error('Error fetching nesting box assignments:', assignError); throw assignError; }
  const assignments = (allAssignments || []).filter((a: any) => eligibleFarmIds.has(a.farm_id));
  if (assignments.length === 0) { console.log('No eligible nesting box assignments found'); return 0; }

  console.log(`Found ${assignments.length} nesting box assignments`);

  const farmIds = assignments.map((a: any) => a.farm_id);
  const farmTimezones = await getFarmTimezones(supabase, farmIds);

  const boxIds = assignments.map((a: any) => a.nesting_box_id);
  const { data: boxes } = await supabase
    .from('nesting_boxes')
    .select('id, housing_id, name_or_number')
    .in('id', boxIds);

  const boxMap = new Map((boxes || []).map((b: any) => [b.id, b]));

  const assignmentsByFarm: Record<string, any[]> = {};
  for (const a of assignments) {
    if (!assignmentsByFarm[a.farm_id]) assignmentsByFarm[a.farm_id] = [];
    assignmentsByFarm[a.farm_id].push(a);
  }

  let totalCreated = 0;

  for (const [farmId, farmAssignments] of Object.entries(assignmentsByFarm)) {
    const today = getFarmToday(farmTimezones[farmId] || null);

    const { data: existingDuties } = await supabase
      .from('duty_instances')
      .select('related_nesting_box_id')
      .eq('farm_id', farmId)
      .eq('scheduled_for_date', today)
      .not('related_nesting_box_id', 'is', null);

    const existingBoxIds = new Set(existingDuties?.map((d: any) => d.related_nesting_box_id) || []);

    const dutiesToCreate: any[] = [];
    for (const assignment of farmAssignments) {
      if (existingBoxIds.has(assignment.nesting_box_id)) continue;

      const dutyId = await getOrCreateFarmDuty(supabase, farmId, 'egg_collection');
      if (!dutyId) continue;

      const box = boxMap.get(assignment.nesting_box_id);
      const housingId = box?.housing_id || null;
      const boxName = box?.name_or_number || 'Unknown';

      dutiesToCreate.push({
        farm_id: farmId,
        duty_id: dutyId,
        scheduled_for_date: today,
        status: 'pending',
        related_housing_id: housingId,
        related_nesting_box_id: assignment.nesting_box_id,
        assigned_to_user_id: assignment.assigned_user_id,
        notes: `Auto-generated egg collection for ${boxName}`,
      });
    }

    if (dutiesToCreate.length > 0) {
      const { data: created, error: insertError } = await supabase
        .from('duty_instances')
        .insert(dutiesToCreate)
        .select('id');

      if (insertError) { console.error(`Error creating nesting box duties for farm ${farmId}:`, insertError); throw insertError; }
      totalCreated += created?.length || 0;
    }
  }

  console.log(`Created ${totalCreated} nesting box duty instances`);
  return totalCreated;
}

// ─── PART 3: Incubation milestone duties ───

// Default milestones for a 21-day incubation (chicken).
// For other species, days are proportionally scaled.
const DEFAULT_MILESTONES = [
  { dayOffset: 5,  name: 'Day 5 Candling',    desc: 'First candling – check for fertility and early development', points: 15 },
  { dayOffset: 13, name: 'Day 13 Candling',   desc: 'Second candling – verify continued development, remove clears', points: 15 },
  { dayOffset: 18, name: 'Day 18 Lockdown',   desc: 'Lockdown – increase humidity, stop turning eggs', points: 20 },
  { dayOffset: 21, name: 'Hatch Check',       desc: 'Hatch day – monitor hatching progress', points: 25 },
];
const DEFAULT_INCUBATION_DAYS = 21;

function scaleMilestones(incubationPeriodDays: number) {
  if (!incubationPeriodDays || incubationPeriodDays === DEFAULT_INCUBATION_DAYS) {
    return DEFAULT_MILESTONES;
  }
  const ratio = incubationPeriodDays / DEFAULT_INCUBATION_DAYS;
  return DEFAULT_MILESTONES.map(m => ({
    ...m,
    dayOffset: Math.round(m.dayOffset * ratio),
  }));
}

async function generateIncubationMilestoneDuties(supabase: any, eligibleFarmIds: Set<string>): Promise<number> {
  // Get all active incubation batches — incubation_period_days is on the batch itself
  const { data: allBatches, error: batchError } = await supabase
    .from('incubation_batches')
    .select('id, farm_id, batch_name, start_date, status, incubator_id, incubation_period_days')
    .in('status', ['set', 'incubating', 'candling', 'lockdown', 'hatching']);

  if (batchError) { console.error('Error fetching incubation batches:', batchError); throw batchError; }
  const batches = (allBatches || []).filter((b: any) => eligibleFarmIds.has(b.farm_id));
  if (batches.length === 0) { console.log('No active incubation batches for eligible farms'); return 0; }

  console.log(`Found ${batches.length} active incubation batches`);

  const farmIds = batches.map((b: any) => b.farm_id);
  const farmTimezones = await getFarmTimezones(supabase, farmIds);

  let totalCreated = 0;

  // Group batches by farm
  const batchesByFarm: Record<string, any[]> = {};
  for (const batch of batches) {
    if (!batchesByFarm[batch.farm_id]) batchesByFarm[batch.farm_id] = [];
    batchesByFarm[batch.farm_id].push(batch);
  }

  for (const [farmId, farmBatches] of Object.entries(batchesByFarm)) {
    const today = getFarmToday(farmTimezones[farmId] || null);

    // Get existing incubation duties for today to avoid duplicates
    const { data: existingDuties } = await supabase
      .from('duty_instances')
      .select('related_batch_id, notes')
      .eq('farm_id', farmId)
      .eq('scheduled_for_date', today)
      .not('related_batch_id', 'is', null);

    const existingBatchDutyKeys = new Set(
      (existingDuties || []).map((d: any) => `${d.related_batch_id}:${d.notes}`)
    );

    const dutiesToCreate: any[] = [];

    for (const batch of farmBatches) {
      const incubationPeriod = batch.incubation_period_days || DEFAULT_INCUBATION_DAYS;
      const milestones = scaleMilestones(incubationPeriod);

      for (const milestone of milestones) {
        const milestoneDate = addDaysToDate(batch.start_date, milestone.dayOffset);
        if (milestoneDate !== today) continue;

        const noteText = `${milestone.name} for ${batch.batch_name}`;
        const dutyKey = `${batch.id}:${noteText}`;
        if (existingBatchDutyKeys.has(dutyKey)) continue;

        const dutyId = await getOrCreateFarmDuty(
          supabase, farmId, 'incubation',
          `Incubation: ${milestone.name}`,
          milestone.desc,
          milestone.points
        );
        if (!dutyId) continue;

        dutiesToCreate.push({
          farm_id: farmId,
          duty_id: dutyId,
          scheduled_for_date: today,
          status: 'pending',
          related_batch_id: batch.id,
          related_incubator_id: batch.incubator_id,
          notes: noteText,
        });
      }
    }

    if (dutiesToCreate.length > 0) {
      const { data: created, error: insertError } = await supabase
        .from('duty_instances')
        .insert(dutiesToCreate)
        .select('id');

      if (insertError) { console.error(`Error creating incubation duties for farm ${farmId}:`, insertError); throw insertError; }
      totalCreated += created?.length || 0;
      console.log(`Created ${created?.length || 0} incubation milestone duties for farm ${farmId}`);

      // Create notifications for the farm owner about incubation milestones
      try {
        const { data: farm } = await supabase
          .from('farms')
          .select('owner_user_id, farm_name')
          .eq('id', farmId)
          .single();

        if (farm?.owner_user_id && created?.length) {
          const notifications = dutiesToCreate.map((duty: any, idx: number) => ({
            user_id: farm.owner_user_id,
            farm_id: farmId,
            type: 'duty_reminder',
            title: duty.notes,
            message: `Incubation milestone due today — tap to view details.`,
            action_url: `/duties`,
            related_duty_instance_id: created[idx]?.id || null,
            is_read: false,
          }));

          const { error: notifError } = await supabase
            .from('notifications')
            .insert(notifications);

          if (notifError) {
            console.error(`Error creating milestone notifications for farm ${farmId}:`, notifError);
          } else {
            console.log(`Created ${notifications.length} milestone notifications for farm ${farmId}`);

            // Send email notifications for incubation milestones
            for (const duty of dutiesToCreate) {
              try {
                await fetch(
                  `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-notification-email`,
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
                    },
                    body: JSON.stringify({
                      type: "duty_reminder",
                      userId: farm.owner_user_id,
                      data: {
                        dutyName: duty.notes,
                        farmName: farm.farm_name,
                      },
                    }),
                  }
                );
              } catch (emailErr) {
                console.error("Failed to send milestone email:", emailErr);
              }
            }
          }
        }
      } catch (notifErr) {
        console.error(`Failed to create notifications for farm ${farmId}:`, notifErr);
      }
    }
  }

  console.log(`Created ${totalCreated} incubation milestone duty instances total`);
  return totalCreated;
}

// ─── PART 4: Daily Humidity & Temp Check duties ───

const TIME_OF_DAY_LABELS: Record<number, string[]> = {
  1: [''],
  2: ['Morning', 'Evening'],
  3: ['Morning', 'Afternoon', 'Evening'],
  4: ['Early Morning', 'Late Morning', 'Afternoon', 'Evening'],
};

async function generateHumidityCheckDuties(supabase: any, eligibleFarmIds: Set<string>): Promise<number> {
  // Get all active incubation batches with incubator settings
  const { data: allBatches, error: batchError } = await supabase
    .from('incubation_batches')
    .select('id, farm_id, batch_name, incubator_id')
    .in('status', ['set', 'incubating', 'candling', 'lockdown', 'hatching']);

  if (batchError) { console.error('Error fetching batches for humidity:', batchError); throw batchError; }
  const batches = (allBatches || []).filter((b: any) => eligibleFarmIds.has(b.farm_id));
  if (batches.length === 0) { console.log('No active batches for humidity checks in eligible farms'); return 0; }

  // Fetch incubator settings for humidity_checks_per_day
  const incubatorIds = [...new Set(batches.map((b: any) => b.incubator_id))];
  const { data: incubatorData } = await supabase
    .from('incubators')
    .select('id, humidity_checks_per_day')
    .in('id', incubatorIds);

  const incubatorFreq: Record<string, number> = {};
  for (const inc of (incubatorData || [])) {
    incubatorFreq[inc.id] = inc.humidity_checks_per_day || 1;
  }

  const farmIds = batches.map((b: any) => b.farm_id);
  const farmTimezones = await getFarmTimezones(supabase, farmIds);

  // Group by farm, then dedupe by incubator
  const incubatorsByFarm: Record<string, Map<string, any>> = {};
  for (const batch of batches) {
    if (!incubatorsByFarm[batch.farm_id]) incubatorsByFarm[batch.farm_id] = new Map();
    if (!incubatorsByFarm[batch.farm_id].has(batch.incubator_id)) {
      incubatorsByFarm[batch.farm_id].set(batch.incubator_id, batch);
    }
  }

  let totalCreated = 0;

  for (const [farmId, incubatorMap] of Object.entries(incubatorsByFarm)) {
    const today = getFarmToday(farmTimezones[farmId] || null);

    // Count existing humidity duties for today per incubator
    const { data: existingDuties } = await supabase
      .from('duty_instances')
      .select('related_incubator_id')
      .eq('farm_id', farmId)
      .eq('scheduled_for_date', today)
      .not('related_incubator_id', 'is', null)
      .ilike('notes', '%humidity%');

    const existingCountByIncubator: Record<string, number> = {};
    for (const d of (existingDuties || [])) {
      existingCountByIncubator[d.related_incubator_id] = (existingCountByIncubator[d.related_incubator_id] || 0) + 1;
    }

    const dutiesToCreate: any[] = [];

    for (const [incubatorId, batch] of incubatorMap.entries()) {
      const frequency = Math.min(Math.max(incubatorFreq[incubatorId] || 1, 1), 4);
      const existingCount = existingCountByIncubator[incubatorId] || 0;
      
      if (existingCount >= frequency) continue;

      const dutyId = await getOrCreateFarmDuty(
        supabase, farmId, 'incubation',
        'Humidity & Temp Check',
        'Log humidity and temperature readings for the incubator',
        5
      );
      if (!dutyId) continue;

      const labels = TIME_OF_DAY_LABELS[frequency] || [''];
      // Create only the missing checks
      for (let i = existingCount; i < frequency; i++) {
        const timeLabel = labels[i] ? ` (${labels[i]})` : '';
        dutiesToCreate.push({
          farm_id: farmId,
          duty_id: dutyId,
          scheduled_for_date: today,
          status: 'pending',
          related_incubator_id: incubatorId,
          notes: `Humidity & Temp Check${timeLabel} for ${batch.batch_name}`,
        });
      }
    }

    if (dutiesToCreate.length > 0) {
      const { data: created, error: insertError } = await supabase
        .from('duty_instances')
        .insert(dutiesToCreate)
        .select('id');

      if (insertError) { console.error(`Error creating humidity duties for farm ${farmId}:`, insertError); throw insertError; }
      totalCreated += created?.length || 0;
    }
  }

  console.log(`Created ${totalCreated} humidity check duty instances`);
  return totalCreated;
}
