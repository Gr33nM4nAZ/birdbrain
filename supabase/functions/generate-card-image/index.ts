// Edge function for generating trading card images
// Version: 2.0 - Force redeploy for social sharing fix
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

    console.log(`Generating card image for ${type} with token: ${token}`)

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

    console.log(`Generating card for: ${birdName} (${breedName}) from ${farmName}, ${isMale ? 'Male' : 'Female'}`)

    // Generate the card using Lovable AI (Gemini image generation)
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")
    
    if (!LOVABLE_API_KEY) {
      // Fallback: return a simple SVG card
      console.log("No LOVABLE_API_KEY, returning SVG fallback")
      return generateSvgCard({
        birdName, breedName, farmName, rarityInfo, eggPower, sexInfo,
        totalEggs, age, weightLbs, hasPedigree, isHealthy, isTopProducer, isCenturyClub,
        photoUrl, originFlag, originRegion, strainType, isHeritage, isLegendary,
        productivityOrOffspringRating, hardinessRating, temperamentRating, foragingRating,
        heatChamp, frostWarrior, isQuiet, beginnerFriendly, childFriendly,
        isMale, offspringCount, isProlificSire, isLineageFounder, isVerifiedSire, broodyQueen
      })
    }

    // Use AI to generate a trading card image
    const badges = []
    // Male badges
    if (isProlificSire) badges.push('👑 Prolific Sire')
    if (isLineageFounder && !isProlificSire) badges.push('🌳 Lineage Founder')
    if (isVerifiedSire && !isLineageFounder) badges.push('🦚 Stud Status')
    // Female badges
    if (isCenturyClub) badges.push('🏆 Century Club')
    if (isTopProducer) badges.push('🔥 Top Producer')
    if (broodyQueen) badges.push('🪺 Broody Queen')
    // Universal badges
    if (heatChamp) badges.push('☀️ Heat Champ')
    if (frostWarrior) badges.push('❄️ Frost Warrior')
    if (isQuiet) badges.push('🔇 Quiet Neighbor')
    if (beginnerFriendly) badges.push('😊 Beginner Friendly')
    if (childFriendly) badges.push('👶 Child Friendly')

    const statsSection = isMale 
      ? `STATS (0-100 bars):
- 🧬 Offspring: ${Math.round(productivityOrOffspringRating)} (${offspringCount} sired)
- 🛡️ Hardiness: ${Math.round(hardinessRating)}
- 💜 Temperament: ${Math.round(temperamentRating)}
- 🌿 Foraging: ${Math.round(foragingRating)}

BREEDING STATS: ${offspringCount} offspring sired
Stud Level: ${offspringCount >= 10 ? 'ELITE' : offspringCount >= 5 ? 'PROVEN' : offspringCount > 0 ? 'ACTIVE' : 'NEW'}`
      : `STATS (0-100 bars):
- ⚡ Productivity: ${Math.round(productivityOrOffspringRating)}
- 🛡️ Hardiness: ${Math.round(hardinessRating)}
- 💜 Temperament: ${Math.round(temperamentRating)}
- 🌿 Foraging: ${Math.round(foragingRating)}

EGG STATS: ${totalEggs} eggs total, Power Level: ${eggPower.label}`

    const prompt = `Create a sleek trading card image for a ${isMale ? 'male' : 'female'} bird named "${birdName}".
Breed: ${breedName}
Farm: ${farmName}
Origin: ${originFlag} ${originRegion || 'Unknown'}
Strain: ${strainType || 'Standard'}
Rarity: ${rarityInfo.label} (color: ${rarityInfo.color})

${statsSection}

Sex: ${sexInfo.symbol} ${sexInfo.label}
${age ? `Age: ${age}` : ''}
${hasPedigree ? '🌳 Has Pedigree lineage' : ''}
${isHealthy ? '❤️ Verified Healthy' : ''}

BADGES: ${badges.join(', ') || 'None'}

Style: Modern trading card with dark gradient background (slate-900), ${isLegendary ? 'animated purple glow border' : isHeritage ? 'vintage amber texture overlay' : 'clean dark border'}.
The card should be 1200x630 pixels (social media preview size).
Include the bird name prominently, breed name below it.
Add stat bars on the right side with colored progress bars.
${isMale ? 'Use blue/cyan color scheme for male stats. Show "Offspring" instead of "Productivity".' : 'Use amber/orange color scheme for female stats. Show egg production stats.'}
${rarityInfo.label} badge at top right with color ${rarityInfo.color}.
${originRegion ? `Origin flag ${originFlag} at top left.` : ''}
${strainType ? `"${strainType}" badge below rarity badge.` : ''}
Footer text: "🐔 BirdBrain Farm Hub"
Ultra high resolution, professional trading card design, collectible feel.`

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
    return generateSvgCard({
      birdName, breedName, farmName, rarityInfo, eggPower, sexInfo,
      totalEggs, age, weightLbs, hasPedigree, isHealthy, isTopProducer, isCenturyClub,
      photoUrl, originFlag, originRegion, strainType, isHeritage, isLegendary,
      productivityOrOffspringRating, hardinessRating, temperamentRating, foragingRating,
      heatChamp, frostWarrior, isQuiet, beginnerFriendly, childFriendly,
      isMale, offspringCount, isProlificSire, isLineageFounder, isVerifiedSire, broodyQueen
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

interface CardData {
  birdName: string
  breedName: string
  farmName: string
  rarityInfo: { label: string; color: string; borderColor: string }
  eggPower: { label: string; level: number }
  sexInfo: { symbol: string; label: string }
  totalEggs: number
  age: string
  weightLbs: string | null
  hasPedigree: boolean
  isHealthy: boolean
  isTopProducer: boolean
  isCenturyClub: boolean
  photoUrl: string | null
  originFlag: string
  originRegion: string | null
  strainType: string | null
  isHeritage: boolean
  isLegendary: boolean
  productivityOrOffspringRating: number
  hardinessRating: number
  temperamentRating: number
  foragingRating: number
  heatChamp: boolean
  frostWarrior: boolean
  isQuiet: boolean
  beginnerFriendly: boolean
  childFriendly: boolean
  // Sex-specific
  isMale: boolean
  offspringCount: number
  isProlificSire: boolean
  isLineageFounder: boolean
  isVerifiedSire: boolean
  broodyQueen: boolean
}

function generateSvgCard(data: CardData): Response {
  const {
    birdName, breedName, farmName, rarityInfo, eggPower, sexInfo,
    totalEggs, age, weightLbs, hasPedigree, isHealthy, isTopProducer, isCenturyClub,
    originFlag, originRegion, strainType, isHeritage, isLegendary,
    productivityOrOffspringRating, hardinessRating, temperamentRating, foragingRating,
    heatChamp, frostWarrior, isQuiet, beginnerFriendly, childFriendly,
    isMale, offspringCount, isProlificSire, isLineageFounder, isVerifiedSire, broodyQueen
  } = data

  // Collect badges - sex-specific
  const badges: string[] = []
  // Male badges
  if (isProlificSire) badges.push('👑 Prolific')
  if (isLineageFounder && !isProlificSire) badges.push('🌳 Founder')
  if (isVerifiedSire && !isLineageFounder) badges.push('🦚 Stud')
  // Female badges
  if (isCenturyClub) badges.push('🏆 Century')
  if (isTopProducer) badges.push('🔥 Top Producer')
  if (broodyQueen) badges.push('🪺 Broody')
  // Universal badges
  if (heatChamp) badges.push('☀️ Heat')
  if (frostWarrior) badges.push('❄️ Frost')
  if (isQuiet) badges.push('🔇 Quiet')
  if (beginnerFriendly) badges.push('😊 Beginner')
  if (childFriendly) badges.push('👶 Kid Safe')

  const borderColor = isLegendary ? '#a78bfa' : isHeritage ? '#d97706' : '#334155'
  const glowColor = isLegendary ? 'rgba(167,139,250,0.5)' : isHeritage ? 'rgba(217,119,6,0.3)' : 'none'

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
    <linearGradient id="statsBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1e293b"/>
      <stop offset="100%" style="stop-color:#0f172a"/>
    </linearGradient>
    <linearGradient id="eggBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:rgba(245,158,11,0.15)"/>
      <stop offset="100%" style="stop-color:rgba(249,115,22,0.08)"/>
    </linearGradient>
    ${isHeritage ? `
    <pattern id="vintageTexture" patternUnits="userSpaceOnUse" width="4" height="4">
      <rect width="4" height="4" fill="rgba(217,119,6,0.05)"/>
      <circle cx="2" cy="2" r="0.5" fill="rgba(217,119,6,0.1)"/>
    </pattern>
    ` : ''}
    <filter id="glow">
      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
      <feMerge>
        <feMergeNode in="coloredBlur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  
  <!-- Background -->
  <rect width="1200" height="630" fill="url(#bg)"/>
  
  <!-- Card glow for legendary -->
  ${isLegendary ? `<rect x="20" y="20" width="1160" height="590" rx="24" ry="24" fill="none" stroke="${glowColor}" stroke-width="8" filter="url(#glow)"/>` : ''}
  
  <!-- Card container -->
  <rect x="24" y="24" width="1152" height="582" rx="24" ry="24" fill="url(#cardBg)" stroke="${borderColor}" stroke-width="3"/>
  
  <!-- Heritage texture overlay -->
  ${isHeritage ? `<rect x="24" y="24" width="1152" height="582" rx="24" ry="24" fill="url(#vintageTexture)"/>` : ''}
  
  <!-- Left side - Photo area -->
  <rect x="24" y="24" width="420" height="582" rx="24" ry="24" fill="#f97316"/>
  <text x="234" y="280" font-size="100" text-anchor="middle" fill="white">🐔</text>
  
  <!-- Name overlay at bottom of photo -->
  <rect x="24" y="420" width="420" height="186" fill="rgba(15,23,42,0.95)" rx="0" ry="24"/>
  <text x="50" y="480" font-size="36" font-weight="bold" fill="white" font-family="system-ui">${escapeXml(birdName)}</text>
  <text x="50" y="520" font-size="20" fill="#94a3b8" font-family="system-ui">${escapeXml(breedName)}</text>
  
  <!-- Origin Flag -->
  ${originRegion ? `
  <rect x="50" y="545" width="120" height="28" rx="14" fill="rgba(71,85,105,0.8)"/>
  <text x="70" y="566" font-size="16" fill="white" font-family="system-ui">${originFlag} ${escapeXml(originRegion.substring(0, 8))}</text>
  ` : ''}
  
  <!-- Right side content -->
  
  <!-- Rarity badge - Top Right -->
  <rect x="1010" y="40" width="120" height="36" rx="18" ry="18" fill="${rarityInfo.color}"/>
  <text x="1070" y="65" font-size="13" font-weight="bold" fill="white" text-anchor="middle" font-family="system-ui">${rarityInfo.label}</text>
  
  <!-- Strain type badge -->
  ${strainType ? `
  <rect x="1010" y="84" width="120" height="28" rx="14" fill="${isHeritage ? '#92400e' : '#475569'}"/>
  <text x="1070" y="104" font-size="11" font-weight="bold" fill="${isHeritage ? '#fcd34d' : '#e2e8f0'}" text-anchor="middle" font-family="system-ui">${escapeXml(strainType)}</text>
  ` : ''}
  
  <!-- Stats Section -->
  <rect x="460" y="40" width="530" height="150" rx="16" ry="16" fill="url(#statsBg)" stroke="rgba(100,116,139,0.3)" stroke-width="1"/>
  <text x="490" y="70" font-size="12" font-weight="bold" fill="#22d3ee" font-family="system-ui">🎯 STATS</text>
  
  <!-- First Stat Bar (Productivity/Offspring) -->
  <text x="490" y="95" font-size="10" fill="#94a3b8" font-family="system-ui">${isMale ? '🧬 Offspring' : '⚡ Productivity'}</text>
  <text x="710" y="95" font-size="10" font-weight="bold" fill="white" text-anchor="end" font-family="system-ui">${Math.round(productivityOrOffspringRating)}</text>
  <rect x="490" y="100" width="220" height="8" rx="4" fill="#475569"/>
  <rect x="490" y="100" width="${Math.round(productivityOrOffspringRating * 2.2)}" height="8" rx="4" fill="${isMale ? '#38bdf8' : '#fbbf24'}"/>
  
  <!-- Hardiness Bar -->
  <text x="490" y="125" font-size="10" fill="#94a3b8" font-family="system-ui">🛡️ Hardiness</text>
  <text x="710" y="125" font-size="10" font-weight="bold" fill="white" text-anchor="end" font-family="system-ui">${Math.round(hardinessRating)}</text>
  <rect x="490" y="130" width="220" height="8" rx="4" fill="#475569"/>
  <rect x="490" y="130" width="${Math.round(hardinessRating * 2.2)}" height="8" rx="4" fill="#34d399"/>
  
  <!-- Temperament Bar -->
  <text x="730" y="95" font-size="10" fill="#94a3b8" font-family="system-ui">💜 Temperament</text>
  <text x="950" y="95" font-size="10" font-weight="bold" fill="white" text-anchor="end" font-family="system-ui">${Math.round(temperamentRating)}</text>
  <rect x="730" y="100" width="220" height="8" rx="4" fill="#475569"/>
  <rect x="730" y="100" width="${Math.round(temperamentRating * 2.2)}" height="8" rx="4" fill="#f472b6"/>
  
  <!-- Foraging Bar -->
  <text x="730" y="125" font-size="10" fill="#94a3b8" font-family="system-ui">🌿 Foraging</text>
  <text x="950" y="125" font-size="10" font-weight="bold" fill="white" text-anchor="end" font-family="system-ui">${Math.round(foragingRating)}</text>
  <rect x="730" y="130" width="220" height="8" rx="4" fill="#475569"/>
  <rect x="730" y="130" width="${Math.round(foragingRating * 2.2)}" height="8" rx="4" fill="#4ade80"/>
  
  <!-- Production/Breeding Section - Different for male vs female -->
  ${isMale ? `
  <!-- Male: Breeding Stats -->
  <rect x="460" y="200" width="530" height="100" rx="16" ry="16" fill="rgba(56,189,248,0.1)" stroke="rgba(56,189,248,0.3)" stroke-width="1"/>
  <text x="490" y="230" font-size="12" font-weight="bold" fill="#38bdf8" font-family="system-ui">🧬 BREEDING STATS</text>
  
  <!-- DNA icon and count -->
  <circle cx="510" cy="265" r="25" fill="rgba(56,189,248,0.2)" stroke="rgba(56,189,248,0.5)" stroke-width="2"/>
  <text x="510" y="272" font-size="20" text-anchor="middle">🧬</text>
  <text x="550" y="260" font-size="28" font-weight="bold" fill="white" font-family="system-ui">${offspringCount}</text>
  <text x="550" y="280" font-size="11" fill="#94a3b8" font-family="system-ui">Offspring Sired</text>
  
  <!-- Stud level -->
  <text x="950" y="235" font-size="11" fill="#94a3b8" text-anchor="end" font-family="system-ui">Stud Level</text>
  <text x="950" y="265" font-size="22" font-weight="bold" fill="#38bdf8" text-anchor="end" font-family="system-ui">${offspringCount >= 10 ? 'ELITE' : offspringCount >= 5 ? 'PROVEN' : offspringCount > 0 ? 'ACTIVE' : 'NEW'}</text>
  <rect x="820" y="275" width="130" height="10" rx="5" fill="#475569"/>
  <rect x="820" y="275" width="${Math.min(130, Math.round(offspringCount * 13))}" height="10" rx="5" fill="#38bdf8"/>
  ` : `
  <!-- Female: Egg Production -->
  <rect x="460" y="200" width="530" height="100" rx="16" ry="16" fill="url(#eggBg)" stroke="rgba(245,158,11,0.3)" stroke-width="1"/>
  <text x="490" y="230" font-size="12" font-weight="bold" fill="#fbbf24" font-family="system-ui">⚡ EGG PRODUCTION</text>
  
  <!-- Egg icon and count -->
  <ellipse cx="510" cy="265" rx="22" ry="28" fill="#fef3c7" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
  <text x="550" y="260" font-size="28" font-weight="bold" fill="white" font-family="system-ui">${totalEggs}</text>
  <text x="550" y="280" font-size="11" fill="#94a3b8" font-family="system-ui">Total Eggs</text>
  
  <!-- Power level -->
  <text x="950" y="235" font-size="11" fill="#94a3b8" text-anchor="end" font-family="system-ui">Power Level</text>
  <text x="950" y="265" font-size="22" font-weight="bold" fill="#fbbf24" text-anchor="end" font-family="system-ui">${eggPower.label}</text>
  <rect x="820" y="275" width="130" height="10" rx="5" fill="#475569"/>
  <rect x="820" y="275" width="${Math.round(eggPower.level * 1.3)}" height="10" rx="5" fill="#f59e0b"/>
  `}
  
  <!-- Attributes row -->
  <rect x="460" y="310" width="168" height="80" rx="12" ry="12" fill="${hasPedigree ? '#059669' : '#475569'}"/>
  <text x="544" y="345" font-size="24" text-anchor="middle">🌳</text>
  <text x="544" y="370" font-size="11" font-weight="bold" fill="${hasPedigree ? '#d1fae5' : '#94a3b8'}" text-anchor="middle" font-family="system-ui">${hasPedigree ? 'Pedigreed' : 'Unknown'}</text>
  <text x="544" y="383" font-size="9" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui">Heritage</text>
  
  <rect x="640" y="310" width="168" height="80" rx="12" ry="12" fill="${isHealthy ? '#16a34a' : '#475569'}"/>
  <text x="724" y="345" font-size="24" text-anchor="middle">❤️</text>
  <text x="724" y="370" font-size="11" font-weight="bold" fill="${isHealthy ? '#bbf7d0' : '#94a3b8'}" text-anchor="middle" font-family="system-ui">${isHealthy ? 'Verified' : 'Unverified'}</text>
  <text x="724" y="383" font-size="9" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui">Health</text>
  
  <rect x="820" y="310" width="168" height="80" rx="12" ry="12" fill="#475569"/>
  <text x="904" y="345" font-size="24" text-anchor="middle">${sexInfo.symbol === '♂' ? '♂️' : sexInfo.symbol === '♀' ? '♀️' : '❓'}</text>
  <text x="904" y="370" font-size="11" font-weight="bold" fill="#e2e8f0" text-anchor="middle" font-family="system-ui">${sexInfo.label}</text>
  <text x="904" y="383" font-size="9" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui">Sex</text>
  
  <!-- Badges row -->
  ${badges.length > 0 ? `
  <rect x="460" y="400" width="530" height="36" rx="12" ry="12" fill="rgba(71,85,105,0.3)"/>
  <text x="480" y="424" font-size="12" fill="#e2e8f0" font-family="system-ui">${badges.slice(0, 4).join('  •  ')}</text>
  ` : ''}
  
  <!-- Age & Weight badges -->
  ${age || weightLbs ? `
  <rect x="460" y="445" width="260" height="28" rx="14" fill="rgba(71,85,105,0.5)"/>
  <text x="480" y="465" font-size="13" fill="#e2e8f0" font-family="system-ui">${age ? `🎂 ${escapeXml(age)}` : ''}${age && weightLbs ? '  •  ' : ''}${weightLbs ? `⚖️ ${weightLbs}` : ''}</text>
  ` : ''}
  
  <!-- Footer -->
  <line x1="460" y1="560" x2="990" y2="560" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
  <text x="480" y="588" font-size="14" fill="#64748b" font-family="system-ui">🐔 BirdBrain Farm Hub</text>
  <text x="970" y="588" font-size="13" fill="#475569" text-anchor="end" font-family="system-ui">${escapeXml(farmName)}</text>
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
