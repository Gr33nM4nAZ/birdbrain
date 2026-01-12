import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Helper: Get rarity info based on conservation status
function getRarityInfo(conservationStatus: string | null): { label: string; color: string } {
  switch (conservationStatus?.toLowerCase()) {
    case 'threatened':
    case 'critical':
      return { label: 'LEGENDARY', color: '#7c3aed' }
    case 'watch':
      return { label: 'RARE', color: '#f59e0b' }
    case 'recovering':
      return { label: 'UNCOMMON', color: '#64748b' }
    default:
      return { label: 'COMMON', color: '#f97316' }
  }
}

// Helper: Get egg power level
function getEggPower(eggSize: string | null): string {
  switch (eggSize?.toLowerCase()) {
    case 'jumbo': return 'JUMBO'
    case 'extra large': return 'XL'
    case 'large': return 'LARGE'
    case 'medium': return 'MED'
    case 'small': return 'SMALL'
    default: return 'N/A'
  }
}

// Helper: Format age
function formatAge(hatchDate: string | null): string {
  if (!hatchDate) return ''
  const date = new Date(hatchDate)
  const now = new Date()
  const months = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24 * 30))
  const years = Math.floor(months / 12)
  const remainingMonths = months % 12
  
  if (years > 0) {
    return remainingMonths > 0 ? `${years}y ${remainingMonths}mo` : `${years} years`
  }
  if (months > 0) return `${months} months`
  return 'Just hatched'
}

// Helper: Get sex display
function getSexLabel(sex: string): string {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return '♂ Male'
    case 'female': case 'f': return '♀ Female'
    default: return '? Unknown'
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const token = url.searchParams.get('token')
    const type = url.searchParams.get('type') || 'bird'

    if (!token) {
      return new Response('Missing token parameter', { status: 400, headers: corsHeaders })
    }

    console.log(`Generating card image for ${type} with token: ${token}`)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Fetch bird data
    const { data: bird, error } = await supabase
      .from('farm_birds')
      .select(`
        id, display_name, leg_band_id, band_color, sex, species_group,
        current_status, health_status, is_layer, eggs_total_lifetime,
        current_weight_kg, hatch_date,
        pedigree_dam_bird_id, pedigree_sire_bird_id,
        farm_breeds (
          local_name, egg_size, eggs_per_year_estimate,
          global_breeds (
            common_name, egg_shell_color, egg_size, conservation_status
          )
        ),
        farms (farm_name)
      `)
      .eq('share_token', token)
      .eq('is_publicly_shareable', true)
      .single()

    if (error || !bird) {
      console.log('Bird not found:', error)
      return new Response('Bird not found', { status: 404, headers: corsHeaders })
    }

    // Fetch primary photo
    const { data: photos } = await supabase
      .from('bird_profile_media')
      .select('storage_url, is_primary')
      .eq('bird_id', bird.id)
      .order('is_primary', { ascending: false })
      .limit(1)

    const photoUrl = photos?.[0]?.storage_url || null

    // Extract data
    const farmBreed = bird.farm_breeds as any
    const globalBreed = farmBreed?.global_breeds
    const birdName = bird.display_name || bird.leg_band_id || 'Unnamed Bird'
    const breedName = farmBreed?.local_name || globalBreed?.common_name || 'Unknown Breed'
    const farmName = (bird.farms as any)?.farm_name || 'BirdBrain Farm'
    const eggSize = globalBreed?.egg_size || farmBreed?.egg_size
    const conservationStatus = globalBreed?.conservation_status
    const age = formatAge(bird.hatch_date)
    const sexLabel = getSexLabel(bird.sex)
    const rarityInfo = getRarityInfo(conservationStatus)
    const eggPower = getEggPower(eggSize)
    const hasPedigree = !!(bird.pedigree_dam_bird_id || bird.pedigree_sire_bird_id)
    const isHealthy = bird.health_status?.toLowerCase() === 'healthy'
    const isTopProducer = (bird.eggs_total_lifetime || 0) > 200

    console.log(`Generating card for: ${birdName} (${breedName}) from ${farmName}`)

    // Generate the card using Lovable AI (Gemini image generation)
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")
    
    if (!LOVABLE_API_KEY) {
      // Fallback: return a simple SVG card
      console.log("No LOVABLE_API_KEY, returning SVG fallback")
      return generateSvgCard(birdName, breedName, farmName, rarityInfo, eggPower, sexLabel, 
        bird.eggs_total_lifetime || 0, age, hasPedigree, isHealthy, isTopProducer, photoUrl)
    }

    // Use AI to generate a trading card image
    const prompt = `Create a sleek trading card image for a bird named "${birdName}".
Breed: ${breedName}
Farm: ${farmName}
Rarity: ${rarityInfo.label} (color: ${rarityInfo.color})
Stats: ${bird.eggs_total_lifetime || 0} eggs, Power Level: ${eggPower}, Sex: ${sexLabel}
${age ? `Age: ${age}` : ''}
${hasPedigree ? 'Has pedigree lineage' : ''}
${isHealthy ? 'Verified healthy' : ''}
${isTopProducer ? 'Top Producer badge' : ''}

Style: Modern trading card with dark gradient background, clean layout, bold stats.
The card should be 1200x630 pixels (social media preview size).
Include the bird name prominently, breed name below it, and stats on the right side.
Add a ${rarityInfo.label} badge at the top right corner with color ${rarityInfo.color}.
Use emojis for visual appeal: 🥚 for eggs, ⚡ for power level, 🐔 for the brand.
Footer text: "🐔 BirdBrain Farm Hub"
Ultra high resolution, professional trading card design.`

    try {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-image-preview",
          messages: [{ role: "user", content: prompt }],
          modalities: ["image", "text"],
        }),
      })

      if (response.ok) {
        const data = await response.json()
        const imageDataUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url

        if (imageDataUrl && imageDataUrl.startsWith('data:image/')) {
          // Extract base64 data and return as image
          const base64Match = imageDataUrl.match(/^data:image\/(\w+);base64,(.+)$/)
          if (base64Match) {
            const mimeType = `image/${base64Match[1]}`
            const base64Data = base64Match[2]
            const binaryData = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0))
            
            console.log("AI generated card image successfully")
            return new Response(binaryData, {
              headers: {
                ...corsHeaders,
                'Content-Type': mimeType,
                'Cache-Control': 'public, max-age=86400',
              },
            })
          }
        }
      }
      
      console.log("AI image generation failed, using SVG fallback")
    } catch (aiError) {
      console.error("AI generation error:", aiError)
    }

    // Fallback to SVG
    return generateSvgCard(birdName, breedName, farmName, rarityInfo, eggPower, sexLabel,
      bird.eggs_total_lifetime || 0, age, hasPedigree, isHealthy, isTopProducer, photoUrl)

  } catch (error: unknown) {
    console.error('Error generating card image:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

function generateSvgCard(
  birdName: string, 
  breedName: string, 
  farmName: string,
  rarityInfo: { label: string; color: string },
  eggPower: string,
  sexLabel: string,
  totalEggs: number,
  age: string,
  hasPedigree: boolean,
  isHealthy: boolean,
  isTopProducer: boolean,
  photoUrl: string | null
): Response {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1e293b"/>
      <stop offset="50%" style="stop-color:#0f172a"/>
      <stop offset="100%" style="stop-color:#1e293b"/>
    </linearGradient>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#334155"/>
      <stop offset="100%" style="stop-color:#1e293b"/>
    </linearGradient>
    <linearGradient id="eggBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:rgba(245,158,11,0.2)"/>
      <stop offset="100%" style="stop-color:rgba(249,115,22,0.1)"/>
    </linearGradient>
  </defs>
  
  <!-- Background -->
  <rect width="1200" height="630" fill="url(#bg)"/>
  
  <!-- Card container -->
  <rect x="24" y="24" width="1152" height="582" rx="24" ry="24" 
        fill="url(#cardBg)" stroke="${rarityInfo.color}" stroke-width="4"/>
  
  <!-- Left side - Photo area -->
  <rect x="24" y="24" width="550" height="582" rx="24" ry="24" fill="#f97316"/>
  <text x="300" y="300" font-size="120" text-anchor="middle" fill="white">🐔</text>
  
  <!-- Name overlay at bottom of photo -->
  <rect x="24" y="450" width="550" height="156" fill="rgba(15,23,42,0.9)" rx="0" ry="24"/>
  <text x="60" y="520" font-size="42" font-weight="bold" fill="white" font-family="system-ui">${escapeXml(birdName)}</text>
  <text x="60" y="560" font-size="24" fill="#94a3b8" font-family="system-ui">${escapeXml(breedName)}</text>
  
  <!-- Right side - Stats -->
  <!-- Rarity badge -->
  <rect x="1020" y="50" width="120" height="36" rx="18" ry="18" fill="${rarityInfo.color}"/>
  <text x="1080" y="75" font-size="14" font-weight="bold" fill="white" text-anchor="middle" font-family="system-ui">${rarityInfo.label}</text>
  
  <!-- Egg production section -->
  <rect x="600" y="100" width="530" height="140" rx="16" ry="16" fill="url(#eggBg)" stroke="rgba(245,158,11,0.3)" stroke-width="1"/>
  <text x="630" y="135" font-size="14" font-weight="bold" fill="#fbbf24" font-family="system-ui">⚡ EGG PRODUCTION</text>
  
  <ellipse cx="670" cy="190" rx="30" ry="38" fill="#fef3c7" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
  <text x="720" y="185" font-size="36" font-weight="bold" fill="white" font-family="system-ui">${totalEggs}</text>
  <text x="720" y="210" font-size="14" fill="#94a3b8" font-family="system-ui">Total Eggs</text>
  
  <text x="1100" y="160" font-size="12" fill="#94a3b8" text-anchor="end" font-family="system-ui">Power Level</text>
  <text x="1100" y="190" font-size="28" font-weight="bold" fill="#fbbf24" text-anchor="end" font-family="system-ui">${eggPower}</text>
  
  <!-- Power bar -->
  <rect x="980" y="200" width="120" height="12" rx="6" ry="6" fill="#475569"/>
  <rect x="980" y="200" width="84" height="12" rx="6" ry="6" fill="#f59e0b"/>
  
  <!-- Attributes row -->
  <rect x="600" y="260" width="168" height="90" rx="12" ry="12" fill="${hasPedigree ? '#059669' : '#475569'}"/>
  <text x="684" y="295" font-size="28" text-anchor="middle">🌳</text>
  <text x="684" y="325" font-size="12" font-weight="bold" fill="${hasPedigree ? '#d1fae5' : '#94a3b8'}" text-anchor="middle" font-family="system-ui">${hasPedigree ? 'Pedigreed' : 'Unknown'}</text>
  <text x="684" y="340" font-size="10" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui">Heritage</text>
  
  <rect x="781" y="260" width="168" height="90" rx="12" ry="12" fill="${isHealthy ? '#16a34a' : '#475569'}"/>
  <text x="865" y="295" font-size="28" text-anchor="middle">❤️</text>
  <text x="865" y="325" font-size="12" font-weight="bold" fill="${isHealthy ? '#bbf7d0' : '#94a3b8'}" text-anchor="middle" font-family="system-ui">${isHealthy ? 'Verified' : 'Unverified'}</text>
  <text x="865" y="340" font-size="10" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui">Health</text>
  
  <rect x="962" y="260" width="168" height="90" rx="12" ry="12" fill="#475569"/>
  <text x="1046" y="295" font-size="28" text-anchor="middle">${sexLabel.charAt(0)}</text>
  <text x="1046" y="325" font-size="12" font-weight="bold" fill="#e2e8f0" text-anchor="middle" font-family="system-ui">${sexLabel.substring(2)}</text>
  <text x="1046" y="340" font-size="10" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui">Sex</text>
  
  <!-- Badges -->
  ${age ? `
  <rect x="600" y="370" width="auto" height="32" rx="16" ry="16" fill="rgba(71,85,105,0.5)"/>
  <text x="620" y="392" font-size="14" fill="#e2e8f0" font-family="system-ui">🎂 ${escapeXml(age)}</text>
  ` : ''}
  
  ${isTopProducer ? `
  <rect x="750" y="370" width="140" height="32" rx="16" ry="16" fill="#f97316"/>
  <text x="770" y="392" font-size="14" fill="white" font-family="system-ui">🔥 Top Producer</text>
  ` : ''}
  
  <!-- Footer -->
  <line x1="600" y1="550" x2="1130" y2="550" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
  <text x="620" y="580" font-size="14" fill="#64748b" font-family="system-ui">🐔 BirdBrain Farm Hub</text>
  <text x="1110" y="580" font-size="14" fill="#475569" text-anchor="end" font-family="system-ui">${escapeXml(farmName)}</text>
</svg>`

  return new Response(svg, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
