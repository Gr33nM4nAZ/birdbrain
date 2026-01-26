import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get today's date in YYYY-MM-DD format
    const today = new Date().toISOString().split('T')[0];

    console.log(`Generating daily duties for ${today}`);

    // 1. Fetch all active feed/water stations with their assignments
    const { data: stations, error: stationsError } = await supabase
      .from('feed_water_stations')
      .select(`
        id,
        farm_id,
        name,
        station_type,
        housing_id,
        station_duty_assignments(assigned_user_id)
      `);

    if (stationsError) {
      console.error('Error fetching stations:', stationsError);
      throw stationsError;
    }

    if (!stations || stations.length === 0) {
      console.log('No stations found');
      return new Response(
        JSON.stringify({ message: 'No stations found', created: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${stations.length} stations`);

    // 2. For each station, check if a duty already exists for today
    const { data: existingDuties, error: existingError } = await supabase
      .from('duty_instances')
      .select('related_station_id')
      .eq('scheduled_for_date', today)
      .not('related_station_id', 'is', null);

    if (existingError) {
      console.error('Error fetching existing duties:', existingError);
      throw existingError;
    }

    const existingStationIds = new Set(
      existingDuties?.map(d => d.related_station_id) || []
    );

    // 3. Get or create farm_duties for each farm's feed/water tasks
    const farmDutyCache: Record<string, string> = {};
    
    const getOrCreateFarmDuty = async (farmId: string): Promise<string | null> => {
      if (farmDutyCache[farmId]) {
        return farmDutyCache[farmId];
      }

      // Try to find an existing daily feed/water duty for this farm
      const { data: existingDuty } = await supabase
        .from('farm_duties')
        .select('id')
        .eq('farm_id', farmId)
        .eq('duty_category', 'daily')
        .eq('is_active', true)
        .ilike('custom_name', '%feed%water%')
        .maybeSingle();

      if (existingDuty) {
        farmDutyCache[farmId] = existingDuty.id;
        return existingDuty.id;
      }

      // Try broader search for any daily duty
      const { data: anyDailyDuty } = await supabase
        .from('farm_duties')
        .select('id')
        .eq('farm_id', farmId)
        .eq('duty_category', 'daily')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();

      if (anyDailyDuty) {
        farmDutyCache[farmId] = anyDailyDuty.id;
        return anyDailyDuty.id;
      }

      // Get farm owner to create a new duty
      const { data: farm } = await supabase
        .from('farms')
        .select('owner_user_id')
        .eq('id', farmId)
        .single();

      if (!farm) {
        console.error(`Farm not found: ${farmId}`);
        return null;
      }

      // Create a default feed/water duty for this farm
      const { data: newDuty, error: createError } = await supabase
        .from('farm_duties')
        .insert({
          farm_id: farmId,
          custom_name: 'Daily Feed & Water',
          description: 'Check and refill feed and water stations',
          duty_category: 'daily',
          is_recurring: true,
          recurrence_pattern: 'daily',
          is_active: true,
          created_by_user_id: farm.owner_user_id,
          point_value: 5,
        })
        .select('id')
        .single();

      if (createError) {
        console.error(`Error creating farm duty for ${farmId}:`, createError);
        return null;
      }

      farmDutyCache[farmId] = newDuty.id;
      return newDuty.id;
    };

    // 4. Create duty instances for stations that don't have one today
    const dutiesToCreate: any[] = [];

    for (const station of stations) {
      if (existingStationIds.has(station.id)) {
        console.log(`Duty already exists for station ${station.name}`);
        continue;
      }

      const dutyId = await getOrCreateFarmDuty(station.farm_id);
      if (!dutyId) {
        console.log(`Could not get/create duty for farm ${station.farm_id}`);
        continue;
      }

      // Get assigned user from station_duty_assignments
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

    if (dutiesToCreate.length === 0) {
      console.log('No new duties to create');
      return new Response(
        JSON.stringify({ message: 'All duties already exist', created: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. Insert all new duty instances
    const { data: createdDuties, error: insertError } = await supabase
      .from('duty_instances')
      .insert(dutiesToCreate)
      .select('id');

    if (insertError) {
      console.error('Error creating duties:', insertError);
      throw insertError;
    }

    console.log(`Created ${createdDuties?.length || 0} duty instances`);

    return new Response(
      JSON.stringify({ 
        message: 'Daily duties generated successfully',
        created: createdDuties?.length || 0,
        date: today,
      }),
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
