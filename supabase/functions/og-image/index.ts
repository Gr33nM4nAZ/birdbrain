import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const type = url.searchParams.get('type') // 'bird' or 'flock'
    const token = url.searchParams.get('token')
    const origin = url.searchParams.get('origin') || 'https://birdbrain.cloud'

    if (!type || !token) {
      return new Response('Missing type or token parameter', { status: 400 })
    }

    console.log(`Generating OG tags for ${type} with token: ${token}`)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    let title = 'BirdBrain Farm Hub'
    let description = 'Manage your poultry farm with ease'
    let profileUrl = origin
    let imageUrl = `${origin}/birdbrain-logo.png`
    
    // Point to the card image generator for the og:image
    const cardImageUrl = `${supabaseUrl}/functions/v1/generate-card-image?type=${type}&token=${token}`

    if (type === 'bird') {
      const { data: bird, error } = await supabase
        .from('farm_birds')
        .select(`
          id, display_name, leg_band_id, sex, species_group,
          eggs_total_lifetime, current_status,
          farm_breeds (
            local_name, egg_size,
            global_breeds (common_name, conservation_status, egg_size)
          ),
          farms (farm_name)
        `)
        .eq('share_token', token)
        .eq('is_publicly_shareable', true)
        .single()

      if (error || !bird) {
        console.log('Bird not found or not shareable:', error)
        title = 'Bird Profile | BirdBrain Farm Hub'
        description = 'This profile is not available'
      } else {
        const birdName = bird.display_name || bird.leg_band_id || 'Unnamed Bird'
        const farmBreed = bird.farm_breeds as any
        const globalBreed = farmBreed?.global_breeds
        const breedName = farmBreed?.local_name || globalBreed?.common_name || 'Unknown Breed'
        const farmData = bird.farms as any
        const farmName = farmData?.farm_name || 'BirdBrain Farm Hub'
        const conservationStatus = globalBreed?.conservation_status
        const eggSize = globalBreed?.egg_size || farmBreed?.egg_size
        
        // Get rarity label
        let rarity = 'Common'
        if (conservationStatus?.toLowerCase() === 'threatened' || conservationStatus?.toLowerCase() === 'critical') {
          rarity = 'Legendary'
        } else if (conservationStatus?.toLowerCase() === 'watch') {
          rarity = 'Rare'
        } else if (conservationStatus?.toLowerCase() === 'recovering') {
          rarity = 'Uncommon'
        }
        
        // Get power level
        let powerLevel = eggSize || 'N/A'
        
        title = `${birdName} the ${breedName} - BirdBrain Farm Hub`
        description = `Check out this ${rarity} bird from ${farmName}! Power Level: ${powerLevel}.`
        profileUrl = `${origin}/share/bird/${token}`
        imageUrl = cardImageUrl

        // Try to get bird photo as fallback
        const { data: photos } = await supabase
          .from('bird_profile_media')
          .select('storage_url')
          .eq('bird_id', bird.id)
          .order('is_primary', { ascending: false })
          .limit(1)
        
        if (photos?.[0]?.storage_url) {
          // Use card image, or fall back to photo if card generation fails
          imageUrl = cardImageUrl
        }
      }
    } else if (type === 'flock') {
      const { data: flock, error } = await supabase
        .from('flocks')
        .select(`
          id, name, purpose, notes,
          farm_birds (id),
          farms (farm_name)
        `)
        .eq('share_token', token)
        .eq('is_publicly_shareable', true)
        .single()

      if (error || !flock) {
        console.log('Flock not found or not shareable:', error)
        title = 'Flock Profile | BirdBrain Farm Hub'
        description = 'This profile is not available'
      } else {
        const farmData = flock.farms as any
        const farmName = farmData?.farm_name || 'BirdBrain Farm Hub'
        const birds = flock.farm_birds as any[]
        const birdCount = birds?.length || 0
        
        title = `${flock.name} - BirdBrain Farm Hub`
        description = `A flock of ${birdCount} birds${flock.purpose ? ` for ${flock.purpose}` : ''} from ${farmName}`
        profileUrl = `${origin}/share/flock/${token}`
        imageUrl = cardImageUrl
      }
    }

    console.log(`Generated OG tags: title="${title}", imageUrl="${imageUrl}"`)

    // Return HTML with Open Graph meta tags pointing to card image
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHtml(profileUrl)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="BirdBrain Farm Hub">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${escapeHtml(profileUrl)}">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  
  <!-- Favicon -->
  <link rel="icon" type="image/png" href="${origin}/birdbrain-logo.png">
  
  <!-- Redirect to actual page for regular browsers -->
  <meta http-equiv="refresh" content="0; url=${escapeHtml(profileUrl)}">
  <script>window.location.href = "${escapeHtml(profileUrl)}";</script>
</head>
<body>
  <p>Redirecting to <a href="${escapeHtml(profileUrl)}">${escapeHtml(title)}</a>...</p>
</body>
</html>`

    return new Response(html, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    })
  } catch (error) {
    console.error('Error generating OG page:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
