import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const today = new Date().toISOString().split('T')[0];
    console.log(`Generating daily duties for ${today}`);

    let totalCreated = 0;

    // ──────────────────────────────────────────
    // PART 1: Feed/Water Station Duties
    // ──────────────────────────────────────────
    totalCreated += await generateStationDuties(supabase, today);

    // ──────────────────────────────────────────
    // PART 2: Nesting Box Egg Collection Duties
    // ──────────────────────────────────────────
    totalCreated += await generateNestingBoxDuties(supabase, today);

    console.log(`Total duties created: ${totalCreated}`);

    return new Response(
      JSON.stringify({ message: 'Daily duties generated successfully', created: totalCreated, date: today }),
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
  category: 'daily' | 'egg_collection'
): Promise<string | null> {
  const cacheKey = `${category}`;
  if (farmDutyCache[farmId]?.[cacheKey]) return farmDutyCache[farmId][cacheKey];

  const ilike = category === 'daily' ? '%feed%water%' : '%egg%';
  const name = category === 'daily' ? 'Daily Feed & Water' : 'Egg Collection';
  const desc = category === 'daily'
    ? 'Check and refill feed and water stations'
    : 'Collect eggs from nesting boxes';
  const points = category === 'daily' ? 5 : 10;

  // Try exact category match first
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

  // Try name-based fallback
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

  // For daily category, also try any daily duty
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
      point_value: points,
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

// ─── PART 1: Station duties ───

async function generateStationDuties(supabase: any, today: string): Promise<number> {
  const { data: stations, error: stationsError } = await supabase
    .from('feed_water_stations')
    .select(`id, farm_id, name, station_type, housing_id, station_duty_assignments(assigned_user_id)`);

  if (stationsError) { console.error('Error fetching stations:', stationsError); throw stationsError; }
  if (!stations || stations.length === 0) { console.log('No stations found'); return 0; }

  console.log(`Found ${stations.length} stations`);

  const { data: existingDuties, error: existingError } = await supabase
    .from('duty_instances')
    .select('related_station_id')
    .eq('scheduled_for_date', today)
    .not('related_station_id', 'is', null);

  if (existingError) { console.error('Error fetching existing duties:', existingError); throw existingError; }

  const existingStationIds = new Set(existingDuties?.map((d: any) => d.related_station_id) || []);

  const dutiesToCreate: any[] = [];
  for (const station of stations) {
    if (existingStationIds.has(station.id)) continue;
    const dutyId = await getOrCreateFarmDuty(supabase, station.farm_id, 'daily');
    if (!dutyId) continue;

    const assignments = station.station_duty_assignments as { assigned_user_id: string | null }[] | null;
    const assignedUserId = assignments?.[0]?.assigned_user_id || null;

    dutiesToCreate.push({
      farm_id: station.farm_id,
      duty_id: dutyId,
      scheduled_for_date: today,
      status: 'pending',
      related_station_id: station.id,
      related_housing_id: station.housing_id,
      assigned_to_user_id: assignedUserId,
      notes: `Auto-generated for ${station.name} (${station.station_type})`,
    });
  }

  if (dutiesToCreate.length === 0) { console.log('No new station duties to create'); return 0; }

  const { data: created, error: insertError } = await supabase
    .from('duty_instances')
    .insert(dutiesToCreate)
    .select('id');

  if (insertError) { console.error('Error creating station duties:', insertError); throw insertError; }
  console.log(`Created ${created?.length || 0} station duty instances`);
  return created?.length || 0;
}

// ─── PART 2: Nesting box duties ───

async function generateNestingBoxDuties(supabase: any, today: string): Promise<number> {
  const { data: assignments, error: assignError } = await supabase
    .from('nesting_box_duty_assignments')
    .select(`
      id,
      nesting_box_id,
      farm_id,
      assigned_user_id,
      is_active
    `)
    .eq('is_active', true)
    .not('assigned_user_id', 'is', null);

  if (assignError) { console.error('Error fetching nesting box assignments:', assignError); throw assignError; }
  if (!assignments || assignments.length === 0) { console.log('No nesting box assignments found'); return 0; }

  console.log(`Found ${assignments.length} nesting box assignments`);

  // Check which nesting boxes already have duties today
  const { data: existingDuties, error: existingError } = await supabase
    .from('duty_instances')
    .select('related_nesting_box_id')
    .eq('scheduled_for_date', today)
    .not('related_nesting_box_id', 'is', null);

  if (existingError) { console.error('Error fetching existing nesting box duties:', existingError); throw existingError; }

  const existingBoxIds = new Set(existingDuties?.map((d: any) => d.related_nesting_box_id) || []);

  // Get housing_id for each nesting box
  const boxIds = assignments.map((a: any) => a.nesting_box_id);
  const { data: boxes } = await supabase
    .from('nesting_boxes')
    .select('id, housing_id, name_or_number')
    .in('id', boxIds);

  const boxMap = new Map((boxes || []).map((b: any) => [b.id, b]));

  const dutiesToCreate: any[] = [];
  for (const assignment of assignments) {
    if (existingBoxIds.has(assignment.nesting_box_id)) continue;

    const dutyId = await getOrCreateFarmDuty(supabase, assignment.farm_id, 'egg_collection');
    if (!dutyId) continue;

    const box = boxMap.get(assignment.nesting_box_id);
    const housingId = box?.housing_id || null;
    const boxName = box?.name_or_number || 'Unknown';

    dutiesToCreate.push({
      farm_id: assignment.farm_id,
      duty_id: dutyId,
      scheduled_for_date: today,
      status: 'pending',
      related_housing_id: housingId,
      related_nesting_box_id: assignment.nesting_box_id,
      assigned_to_user_id: assignment.assigned_user_id,
      notes: `Auto-generated egg collection for ${boxName}`,
    });
  }

  if (dutiesToCreate.length === 0) { console.log('No new nesting box duties to create'); return 0; }

  const { data: created, error: insertError } = await supabase
    .from('duty_instances')
    .insert(dutiesToCreate)
    .select('id');

  if (insertError) { console.error('Error creating nesting box duties:', insertError); throw insertError; }
  console.log(`Created ${created?.length || 0} nesting box duty instances`);
  return created?.length || 0;
}
