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
    const { batchSize = 5, forceRegenerate = false } = await req.json().catch(() => ({}));
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get breeds that need images
    let query = supabase
      .from('global_breeds')
      .select('id, common_name, species_group, recognized_color_varieties, body_shape_notes')
      .order('common_name');

    if (!forceRegenerate) {
      query = query.is('image_url', null);
    }

    const { data: breeds, error: fetchError } = await query.limit(batchSize);

    if (fetchError) {
      throw new Error(`Failed to fetch breeds: ${fetchError.message}`);
    }

    if (!breeds || breeds.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'All breeds already have images',
          processed: 0 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing ${breeds.length} breeds...`);

    const results: { breedName: string; success: boolean; error?: string; imageUrl?: string }[] = [];

    // Process breeds one at a time to avoid rate limits
    for (const breed of breeds) {
      try {
        console.log(`Generating image for: ${breed.common_name}`);

        // Build characteristics from available data
        const characteristics = [
          breed.recognized_color_varieties,
          breed.body_shape_notes
        ].filter(Boolean).join(', ');

        // Call the generate-breed-image function
        const generateResponse = await fetch(`${supabaseUrl}/functions/v1/generate-breed-image`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            breedName: breed.common_name,
            speciesGroup: breed.species_group,
            characteristics: characteristics || undefined
          }),
        });

        if (!generateResponse.ok) {
          const errorData = await generateResponse.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${generateResponse.status}`);
        }

        const generateData = await generateResponse.json();

        // Update the breed with the new image URL
        const { error: updateError } = await supabase
          .from('global_breeds')
          .update({ image_url: generateData.imageUrl })
          .eq('id', breed.id);

        if (updateError) {
          throw new Error(`Failed to update breed: ${updateError.message}`);
        }

        results.push({
          breedName: breed.common_name,
          success: true,
          imageUrl: generateData.imageUrl
        });

        console.log(`Successfully processed: ${breed.common_name}`);

        // Add a small delay between requests to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 2000));

      } catch (error) {
        console.error(`Error processing ${breed.common_name}:`, error);
        results.push({
          breedName: breed.common_name,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    // Check how many breeds still need images
    const { count: remainingCount } = await supabase
      .from('global_breeds')
      .select('id', { count: 'exact', head: true })
      .is('image_url', null);

    return new Response(
      JSON.stringify({ 
        success: true,
        message: `Processed ${breeds.length} breeds: ${successCount} succeeded, ${failCount} failed`,
        processed: breeds.length,
        succeeded: successCount,
        failed: failCount,
        remaining: remainingCount || 0,
        results 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in seed-breed-images:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to seed images';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
