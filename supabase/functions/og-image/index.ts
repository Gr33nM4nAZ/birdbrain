import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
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

    console.log(`Generating OG image for ${type} with token: ${token}`)

    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    let title = 'BirdBrain Farm Hub'
    let description = 'Manage your poultry farm with ease'
    let imageUrl = `${origin}/birdbrain-logo.png`
    let profileUrl = origin

    if (type === 'bird') {
      // Fetch bird data WITHOUT nested media (more reliable in edge functions)
      const { data: bird, error } = await supabase
        .from('farm_birds')
        .select(`
          id, display_name, leg_band_id, sex, species_group,
          eggs_total_lifetime, current_status,
          farm_breeds (
            local_name,
            global_breeds (common_name)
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
        const breedName = farmBreed?.local_name || farmBreed?.global_breeds?.common_name || 'Unknown Breed'
        const farmData = bird.farms as any
        const farmName = farmData?.farm_name || 'BirdBrain Farm Hub'
        
        title = `${birdName} | ${farmName}`
        description = `Meet ${birdName}, a ${breedName} ${bird.sex || ''} from ${farmName}. ${bird.eggs_total_lifetime || 0} eggs laid!`
        
        // Separate query for photos - more reliable in Edge Functions
        const { data: photos, error: photoError } = await supabase
          .from('bird_profile_media')
          .select('storage_url, is_primary')
          .eq('bird_id', bird.id)
          .order('is_primary', { ascending: false })
          .limit(5)
        
        console.log(`Photo query for bird ${bird.id}: found ${photos?.length || 0} photos, error: ${photoError?.message || 'none'}`)
        
        if (photos && photos.length > 0) {
          const primaryPhoto = photos.find((p: any) => p.is_primary) || photos[0]
          if (primaryPhoto?.storage_url) {
            imageUrl = primaryPhoto.storage_url
            console.log(`Using bird photo: ${imageUrl}`)
          }
        } else {
          console.log(`No photos found for bird ${bird.id}, using default logo`)
        }
        
        profileUrl = `${origin}/share/bird/${token}`
      }
    } else if (type === 'flock') {
      // Fetch flock data WITHOUT nested media (more reliable in edge functions)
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
        
        title = `${flock.name} | ${farmName}`
        description = `A flock of ${birdCount} birds${flock.purpose ? ` for ${flock.purpose}` : ''} from ${farmName}`
        
        // Separate query for photos - more reliable in Edge Functions
        const { data: photos, error: photoError } = await supabase
          .from('flock_media')
          .select('storage_url, is_primary')
          .eq('flock_id', flock.id)
          .order('is_primary', { ascending: false })
          .limit(5)
        
        console.log(`Photo query for flock ${flock.id}: found ${photos?.length || 0} photos, error: ${photoError?.message || 'none'}`)
        
        if (photos && photos.length > 0) {
          const primaryPhoto = photos.find((p: any) => p.is_primary) || photos[0]
          if (primaryPhoto?.storage_url) {
            imageUrl = primaryPhoto.storage_url
            console.log(`Using flock photo: ${imageUrl}`)
          }
        } else {
          console.log(`No photos found for flock ${flock.id}, using default logo`)
        }
        
        profileUrl = `${origin}/share/flock/${token}`
      }
    }

    // Return HTML with Open Graph meta tags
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
        'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}
