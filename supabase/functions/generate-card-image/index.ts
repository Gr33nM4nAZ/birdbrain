// Edge function for generating trading card images as PNG
// Version: 3.0 - SVG to PNG conversion with cache-busting
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Country flags for origin regions
const ORIGIN_FLAGS: Record<string, string> = {
  'usa': '🇺🇸', 'united states': '🇺🇸', 'america': '🇺🇸',
  'italy': '🇮🇹', 'italian': '🇮🇹',
  'england': '🇬🇧', 'uk': '🇬🇧', 'britain': '🇬🇧',
  'france': '🇫🇷', 'french': '🇫🇷',
  'germany': '🇩🇪', 'german': '🇩🇪',
  'holland': '🇳🇱', 'netherlands': '🇳🇱', 'dutch': '🇳🇱',
  'china': '🇨🇳', 'chinese': '🇨🇳',
  'australia': '🇦🇺', 'australian': '🇦🇺',
  'canada': '🇨🇦', 'canadian': '🇨🇦',
  'asia': '🌏', 'indonesia': '🇮🇩', 'japan': '🇯🇵',
  'india': '🇮🇳', 'africa': '🌍', 'europe': '🇪🇺',
  'south america': '🌎', 'wales': '🏴',
}

function getOriginFlag(region: string | null): string {
  if (!region) return '🌐'
  const lower = region.toLowerCase()
  for (const [key, flag] of Object.entries(ORIGIN_FLAGS)) {
    if (lower.includes(key)) return flag
  }
  return '🌐'
}

// Helper: Get rarity info based on conservation status
function getRarityInfo(conservationStatus: string | null): { label: string; color: string; borderColor: string } {
  switch (conservationStatus?.toLowerCase()) {
    case 'threatened':
    case 'critical':
      return { label: 'LEGENDARY', color: '#7c3aed', borderColor: '#a78bfa' }
    case 'watch':
      return { label: 'RARE', color: '#f59e0b', borderColor: '#fbbf24' }
    case 'recovering':
      return { label: 'UNCOMMON', color: '#64748b', borderColor: '#94a3b8' }
    default:
      return { label: 'COMMON', color: '#f97316', borderColor: '#fb923c' }
  }
}

// Helper: Get egg power level
function getEggPower(eggSize: string | null): { label: string; level: number } {
  switch (eggSize?.toLowerCase()) {
    case 'jumbo': return { label: 'JUMBO', level: 100 }
    case 'extra large': return { label: 'XL', level: 85 }
    case 'large': return { label: 'LARGE', level: 70 }
    case 'medium': return { label: 'MED', level: 50 }
    case 'small': return { label: 'SMALL', level: 30 }
    default: return { label: 'N/A', level: 0 }
  }
}

// Helper: Convert text rating to percentage
function getRatingFromText(rating: string | null): number {
  if (!rating) return 50
  switch (rating.toLowerCase()) {
    case 'excellent': case 'very high': case 'extreme': return 100
    case 'very good': case 'high': return 80
    case 'good': case 'moderate': case 'medium': return 60
    case 'fair': case 'average': case 'variable': return 50
    case 'low': case 'poor': return 30
    case 'none': case 'non-setters': return 10
    default: return 50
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
function getSexLabel(sex: string): { symbol: string; label: string } {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return { symbol: '♂', label: 'Male' }
    case 'female': case 'f': return { symbol: '♀', label: 'Female' }
    default: return { symbol: '?', label: 'Unknown' }
  }
}

// Helper: Check if male
function isMaleBird(sex: string): boolean {
  return sex?.toLowerCase() === 'male' || sex?.toLowerCase() === 'm'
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

    console.log(`[v3] Generating PNG card image for ${type} with token: ${token}`)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Fetch bird data with all collectible traits
    const { data: bird, error } = await supabase
      .from('farm_birds')
      .select(`
        id, display_name, leg_band_id, band_color, sex, species_group,
        current_status, health_status, is_layer, eggs_total_lifetime,
        current_weight_kg, hatch_date, last_health_check_date,
        pedigree_dam_bird_id, pedigree_sire_bird_id,
        farm_breeds (
          local_name, egg_size, eggs_per_year_estimate,
          global_breeds (
            common_name, egg_shell_color, egg_size, conservation_status,
            eggs_per_year_estimate, origin_region, strain_type,
            foraging_ability, noise_level, flight_ability,
            heat_tolerance, cold_tolerance, broodiness_tendency,
            general_hardiness, beginner_friendly, child_friendly,
            avg_user_rating_temperament, avg_user_rating_hardiness,
            avg_user_rating_productivity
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
    const eggsPerYear = globalBreed?.eggs_per_year_estimate || farmBreed?.eggs_per_year_estimate || 0
    const age = formatAge(bird.hatch_date)
    const weightLbs = bird.current_weight_kg ? `${(bird.current_weight_kg * 2.205).toFixed(1)} lbs` : null
    const sexInfo = getSexLabel(bird.sex)
    const isMale = isMaleBird(bird.sex)
    const rarityInfo = getRarityInfo(conservationStatus)
    const eggPower = getEggPower(eggSize)
    const hasPedigree = !!(bird.pedigree_dam_bird_id || bird.pedigree_sire_bird_id)
    const isHealthy = bird.health_status?.toLowerCase() === 'healthy'
    const totalEggs = bird.eggs_total_lifetime || 0
    
    // For male birds, fetch offspring count
    let offspringCount = 0
    if (isMale) {
      const { count } = await supabase
        .from('farm_birds')
        .select('*', { count: 'exact', head: true })
        .eq('pedigree_sire_bird_id', bird.id)
      offspringCount = count || 0
    }
    
    // Female-specific badges
    const isTopProducer = !isMale && totalEggs > 200
    const isCenturyClub = !isMale && totalEggs >= 100
    
    // Male-specific badges
    const isProlificSire = isMale && offspringCount >= 10
    const isLineageFounder = isMale && offspringCount >= 5
    const isVerifiedSire = isMale && offspringCount > 0

    // New collectible traits
    const originRegion = globalBreed?.origin_region || null
    const originFlag = getOriginFlag(originRegion)
    const strainType = globalBreed?.strain_type || null
    const isHeritage = strainType?.toLowerCase() === 'heritage'
    const isLegendary = conservationStatus?.toLowerCase() === 'threatened' || conservationStatus?.toLowerCase() === 'critical'
    
    // Stat ratings - different for male vs female
    const productivityOrOffspringRating = isMale
      ? Math.min(100, offspringCount * 10) // 10 offspring = 100%
      : globalBreed?.avg_user_rating_productivity 
        ? globalBreed.avg_user_rating_productivity * 20 
        : (eggsPerYear ? Math.min(100, (eggsPerYear / 300) * 100) : 50)
    const hardinessRating = globalBreed?.avg_user_rating_hardiness 
      ? globalBreed.avg_user_rating_hardiness * 20 
      : getRatingFromText(globalBreed?.general_hardiness)
    const temperamentRating = globalBreed?.avg_user_rating_temperament 
      ? globalBreed.avg_user_rating_temperament * 20 
      : 50
    const foragingRating = getRatingFromText(globalBreed?.foraging_ability)
    
    // Climate badges
    const heatChamp = globalBreed?.heat_tolerance?.toLowerCase() === 'high' || globalBreed?.heat_tolerance?.toLowerCase() === 'extreme'
    const frostWarrior = globalBreed?.cold_tolerance?.toLowerCase() === 'high' || globalBreed?.cold_tolerance?.toLowerCase() === 'extreme'
    const isQuiet = globalBreed?.noise_level?.toLowerCase() === 'low'
    const beginnerFriendly = globalBreed?.beginner_friendly === true
    const childFriendly = globalBreed?.child_friendly === true
    const broodyQueen = !isMale && (globalBreed?.broodiness_tendency?.toLowerCase() === 'very high' || globalBreed?.broodiness_tendency?.toLowerCase() === 'high')

    console.log(`Generating PNG for: ${birdName} (${breedName}) from ${farmName}, ${isMale ? 'Male' : 'Female'}`)

    // Generate card using Lovable AI image generation
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY not configured')
      return new Response('Server configuration error', { status: 500, headers: corsHeaders })
    }

    // Build a detailed prompt for the trading card
    const achievementsList: string[] = []
    if (isProlificSire) achievementsList.push('Prolific Sire badge')
    else if (isLineageFounder) achievementsList.push('Lineage Founder badge')
    else if (isVerifiedSire) achievementsList.push('Stud Status badge')
    if (isCenturyClub) achievementsList.push('Century Club trophy')
    if (isTopProducer) achievementsList.push('Top Producer flame')
    if (broodyQueen) achievementsList.push('Broody Queen nest badge')
    
    const climateBadgesList: string[] = []
    if (heatChamp) climateBadgesList.push('Heat Champion sun badge')
    if (frostWarrior) climateBadgesList.push('Frost Warrior snowflake badge')
    if (isQuiet) climateBadgesList.push('Quiet badge')
    if (beginnerFriendly) climateBadgesList.push('Beginner Friendly badge')
    if (childFriendly) climateBadgesList.push('Kid Safe badge')

    const sexSpecificSection = isMale 
      ? `BREEDING STATS section with blue gradient header showing: Offspring count: ${offspringCount}, Fertility rating bar` 
      : `EGG PRODUCTION section with amber gradient header showing: Total Eggs: ${totalEggs}, Eggs/Year: ${eggsPerYear || 'N/A'}, Size: ${eggPower.label}, Production rating bar`

    const prompt = `Create a high-quality vertical trading card (3:4 aspect ratio like 600x800) for a poultry bird with these EXACT elements:

CARD STYLE: Dark slate gradient background (#334155 to #1e293b), rounded corners, ${isLegendary ? 'purple glowing border' : isHeritage ? 'amber heritage border' : 'subtle dark border'}

TOP SECTION:
- Large bird photo area (placeholder with orange gradient if no photo)
- ${originFlag} flag emoji in top left corner showing origin: ${originRegion || 'Unknown'}
- Farm name "${farmName}" in small text at top

HEADER:
- Bird name: "${birdName}" in large white bold text
- Breed: "${breedName}" underneath in smaller gray text
- Sex symbol: ${sexInfo.symbol} ${sexInfo.label} (${isMale ? 'blue' : 'pink'} colored)
- Rarity badge: "${rarityInfo.label}" with ${rarityInfo.color} background${isHeritage ? '\n- Heritage strain golden badge' : ''}

STATS SECTION (horizontal progress bars with icons):
- ${isMale ? 'Offspring' : 'Productivity'}: ${Math.round(productivityOrOffspringRating)}% (orange bar)
- Hardiness: ${Math.round(hardinessRating)}% (green bar)
- Temperament: ${Math.round(temperamentRating)}% (purple bar)
- Foraging: ${Math.round(foragingRating)}% (emerald bar)

ATTRIBUTE CARDS (3 small cards in a row):
- Rarity: ${rarityInfo.label} (${rarityInfo.color})
- Heritage: ${hasPedigree ? 'Verified' : 'Unknown'} (amber if verified)
- Health: ${isHealthy ? 'Healthy' : 'Unknown'} (green if healthy)

${sexSpecificSection}

${achievementsList.length > 0 ? `ACHIEVEMENT BADGES: ${achievementsList.join(', ')}` : ''}
${climateBadgesList.length > 0 ? `CLIMATE BADGES: ${climateBadgesList.join(', ')}` : ''}

BOTTOM INFO:
- Age: ${age || 'Unknown'}
- Weight: ${weightLbs || 'N/A'}
- BirdBrain logo/branding subtle in corner

Style: Modern, clean, premium trading card aesthetic like Pokemon or sports cards. Dark theme, glowing accents, high contrast text. Professional quality.`

    console.log('Sending prompt to Lovable AI for image generation...')

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"]
      })
    })

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text()
      console.error('Lovable AI error:', aiResponse.status, errorText)
      return new Response(`AI generation failed: ${errorText}`, { status: 500, headers: corsHeaders })
    }

    const aiData = await aiResponse.json()
    console.log('AI response received')

    // Extract the base64 image from the response
    const imageUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url

    if (!imageUrl) {
      console.error('No image in AI response:', JSON.stringify(aiData).slice(0, 500))
      return new Response('Failed to generate image', { status: 500, headers: corsHeaders })
    }

    // The image URL is a data URL like "data:image/png;base64,..."
    // Extract the base64 data and convert to binary
    const base64Match = imageUrl.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/)
    if (!base64Match) {
      console.error('Invalid image format:', imageUrl.slice(0, 100))
      return new Response('Invalid image format', { status: 500, headers: corsHeaders })
    }

    const imageFormat = base64Match[1]
    const base64Data = base64Match[2]
    
    // Decode base64 to binary
    const binaryString = atob(base64Data)
    const bytes = new Uint8Array(binaryString.length)
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i)
    }

    console.log(`Returning ${imageFormat} image, ${bytes.length} bytes`)

    return new Response(bytes, {
      headers: {
        ...corsHeaders,
        'Content-Type': `image/${imageFormat}`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    })

  } catch (error: unknown) {
    console.error('Error generating card image:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
