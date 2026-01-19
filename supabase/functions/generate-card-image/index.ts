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

    console.log(`Generating card for: ${birdName} (${breedName}) from ${farmName}, ${isMale ? 'Male' : 'Female'}`)

    // Always generate the SVG card that matches the webpage design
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
    photoUrl, originFlag, originRegion, strainType, isHeritage, isLegendary,
    productivityOrOffspringRating, hardinessRating, temperamentRating, foragingRating,
    heatChamp, frostWarrior, isQuiet, beginnerFriendly, childFriendly,
    isMale, offspringCount, isProlificSire, isLineageFounder, isVerifiedSire, broodyQueen
  } = data

  // Collect badges - sex-specific
  const achievementBadges: { emoji: string; label: string; color: string }[] = []
  // Male badges
  if (isProlificSire) achievementBadges.push({ emoji: '👑', label: 'Prolific Sire', color: '#38bdf8' })
  else if (isLineageFounder) achievementBadges.push({ emoji: '🌳', label: 'Lineage Founder', color: '#2dd4bf' })
  else if (isVerifiedSire) achievementBadges.push({ emoji: '🦚', label: 'Stud Status', color: '#3b82f6' })
  // Female badges
  if (isCenturyClub) achievementBadges.push({ emoji: '🏆', label: 'Century Club', color: '#fbbf24' })
  if (isTopProducer) achievementBadges.push({ emoji: '🔥', label: 'Top Producer', color: '#f97316' })
  if (broodyQueen) achievementBadges.push({ emoji: '🪺', label: 'Broody Queen', color: '#a855f7' })
  
  const climateBadges: { emoji: string; label: string; color: string }[] = []
  if (heatChamp) climateBadges.push({ emoji: '☀️', label: 'Heat Champ', color: '#f97316' })
  if (frostWarrior) climateBadges.push({ emoji: '❄️', label: 'Frost Warrior', color: '#38bdf8' })
  if (isQuiet) climateBadges.push({ emoji: '🔇', label: 'Quiet', color: '#64748b' })
  if (beginnerFriendly) climateBadges.push({ emoji: '😊', label: 'Beginner OK', color: '#22c55e' })
  if (childFriendly) climateBadges.push({ emoji: '👶', label: 'Kid Safe', color: '#f472b6' })

  const borderColor = isLegendary ? '#a78bfa' : isHeritage ? '#d97706' : '#475569'
  const glowColor = isLegendary ? 'rgba(167,139,250,0.6)' : isHeritage ? 'rgba(217,119,6,0.4)' : 'none'
  
  // Vertical card: 800 x 1200 (portrait, like the webpage)
  const cardWidth = 800
  const cardHeight = 1200
  const photoHeight = 400
  
  // Stat bar helper
  const renderStatBar = (x: number, y: number, label: string, value: number, color: string, icon: string) => `
    <text x="${x}" y="${y}" font-size="12" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif">${icon} ${escapeXml(label)}</text>
    <text x="${x + 175}" y="${y}" font-size="12" font-weight="bold" fill="white" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">${Math.round(value)}</text>
    <rect x="${x}" y="${y + 5}" width="175" height="8" rx="4" fill="#475569"/>
    <rect x="${x}" y="${y + 5}" width="${Math.round(value * 1.75)}" height="8" rx="4" fill="${color}"/>`

  // Badge helper
  const renderBadge = (x: number, y: number, emoji: string, label: string, bgColor: string) => `
    <rect x="${x}" y="${y}" width="${label.length * 8 + 30}" height="26" rx="13" fill="${bgColor}" fill-opacity="0.3"/>
    <text x="${x + 12}" y="${y + 18}" font-size="12" font-family="system-ui, -apple-system, sans-serif">${emoji}</text>
    <text x="${x + 28}" y="${y + 18}" font-size="11" font-weight="600" fill="white" font-family="system-ui, -apple-system, sans-serif">${escapeXml(label)}</text>`

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${cardWidth}" height="${cardHeight}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#334155"/>
      <stop offset="100%" style="stop-color:#1e293b"/>
    </linearGradient>
    <linearGradient id="photoBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#f97316"/>
      <stop offset="100%" style="stop-color:#ea580c"/>
    </linearGradient>
    <linearGradient id="photoOverlay" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:rgba(15,23,42,0)"/>
      <stop offset="50%" style="stop-color:rgba(15,23,42,0.2)"/>
      <stop offset="100%" style="stop-color:rgba(15,23,42,0.95)"/>
    </linearGradient>
    <linearGradient id="statsBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#1e293b"/>
      <stop offset="50%" style="stop-color:#1e293b"/>
      <stop offset="100%" style="stop-color:#1e293b"/>
    </linearGradient>
    <linearGradient id="eggSectionBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:rgba(245,158,11,0.1)"/>
      <stop offset="50%" style="stop-color:rgba(249,115,22,0.1)"/>
      <stop offset="100%" style="stop-color:rgba(245,158,11,0.1)"/>
    </linearGradient>
    <linearGradient id="breedingSectionBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:rgba(56,189,248,0.1)"/>
      <stop offset="50%" style="stop-color:rgba(34,211,238,0.1)"/>
      <stop offset="100%" style="stop-color:rgba(56,189,248,0.1)"/>
    </linearGradient>
    <clipPath id="photoClip">
      <rect x="20" y="20" width="${cardWidth - 40}" height="${photoHeight}" rx="16"/>
    </clipPath>
    <clipPath id="cardClip">
      <rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="20"/>
    </clipPath>
    ${isHeritage ? `
    <pattern id="vintageTexture" patternUnits="userSpaceOnUse" width="6" height="6">
      <rect width="6" height="6" fill="rgba(217,119,6,0.03)"/>
      <circle cx="3" cy="3" r="0.8" fill="rgba(217,119,6,0.08)"/>
    </pattern>` : ''}
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  
  <!-- Outer glow for legendary/heritage -->
  ${isLegendary || isHeritage ? `<rect x="-8" y="-8" width="${cardWidth + 16}" height="${cardHeight + 16}" rx="28" fill="none" stroke="${glowColor}" stroke-width="8" filter="url(#glow)"/>` : ''}
  
  <!-- Card background -->
  <rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="20" fill="url(#cardBg)" stroke="${borderColor}" stroke-width="3"/>
  
  <!-- Heritage texture overlay -->
  ${isHeritage ? `<rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="20" fill="url(#vintageTexture)" clip-path="url(#cardClip)"/>` : ''}
  
  <!-- Photo Section -->
  <g clip-path="url(#photoClip)">
    ${photoUrl ? `
    <image href="${escapeXml(photoUrl)}" x="20" y="20" width="${cardWidth - 40}" height="${photoHeight}" preserveAspectRatio="xMidYMid slice"/>
    ` : `
    <rect x="20" y="20" width="${cardWidth - 40}" height="${photoHeight}" fill="url(#photoBg)"/>
    <text x="${cardWidth / 2}" y="${20 + photoHeight / 2 + 30}" font-size="120" text-anchor="middle">🐔</text>
    `}
    <!-- Gradient overlay -->
    <rect x="20" y="20" width="${cardWidth - 40}" height="${photoHeight}" fill="url(#photoOverlay)"/>
  </g>
  
  <!-- Origin Flag Badge (top left) -->
  ${originRegion ? `
  <circle cx="55" cy="55" r="28" fill="rgba(0,0,0,0.5)"/>
  <text x="55" y="62" font-size="24" text-anchor="middle">${originFlag}</text>
  ` : ''}
  
  <!-- Rarity Badge (top right) -->
  <rect x="${cardWidth - 145}" y="35" width="115" height="34" rx="17" fill="${rarityInfo.color}"/>
  <text x="${cardWidth - 88}" y="58" font-size="12" font-weight="bold" fill="white" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${rarityInfo.label}</text>
  
  <!-- Strain Type Badge (below rarity) -->
  ${strainType ? `
  <rect x="${cardWidth - 135}" y="76" width="105" height="26" rx="13" fill="${isHeritage ? 'rgba(146,64,14,0.9)' : 'rgba(71,85,105,0.9)'}"/>
  <text x="${cardWidth - 83}" y="94" font-size="10" font-weight="bold" fill="${isHeritage ? '#fcd34d' : '#e2e8f0'}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${escapeXml(strainType)}</text>
  ` : ''}
  
  <!-- Name & Breed overlay on photo -->
  <text x="40" y="${photoHeight - 30}" font-size="36" font-weight="bold" fill="white" font-family="system-ui, -apple-system, sans-serif" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.5))">${escapeXml(birdName)}</text>
  <text x="40" y="${photoHeight - 2}" font-size="18" fill="rgba(255,255,255,0.7)" font-family="system-ui, -apple-system, sans-serif">${escapeXml(breedName)}</text>
  
  <!-- Status Badge (bottom right of photo) -->
  <rect x="${cardWidth - 130}" y="${photoHeight - 45}" width="90" height="28" rx="14" fill="#22c55e"/>
  <text x="${cardWidth - 85}" y="${photoHeight - 25}" font-size="11" font-weight="bold" fill="white" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">ACTIVE</text>
  
  <!-- STATS SECTION -->
  <rect x="20" y="${photoHeight + 30}" width="${cardWidth - 40}" height="130" rx="16" fill="url(#statsBg)" stroke="rgba(100,116,139,0.2)" stroke-width="1"/>
  <text x="45" y="${photoHeight + 58}" font-size="13" font-weight="bold" fill="#22d3ee" font-family="system-ui, -apple-system, sans-serif">🎯 STATS</text>
  
  <!-- Stats Grid (2 columns) -->
  ${renderStatBar(45, photoHeight + 80, isMale ? 'Offspring' : 'Productivity', productivityOrOffspringRating, isMale ? '#38bdf8' : '#fbbf24', isMale ? '🧬' : '⚡')}
  ${renderStatBar(cardWidth / 2 + 20, photoHeight + 80, 'Hardiness', hardinessRating, '#34d399', '🛡️')}
  ${renderStatBar(45, photoHeight + 115, 'Temperament', temperamentRating, '#f472b6', '💜')}
  ${renderStatBar(cardWidth / 2 + 20, photoHeight + 115, 'Foraging', foragingRating, '#4ade80', '🌿')}
  
  <!-- PRODUCTION/BREEDING SECTION -->
  ${isMale ? `
  <!-- Male: Breeding Stats -->
  <rect x="20" y="${photoHeight + 175}" width="${cardWidth - 40}" height="120" rx="16" fill="url(#breedingSectionBg)" stroke="rgba(56,189,248,0.2)" stroke-width="1"/>
  <text x="45" y="${photoHeight + 203}" font-size="13" font-weight="bold" fill="#38bdf8" font-family="system-ui, -apple-system, sans-serif">🧬 BREEDING STATS</text>
  
  <!-- Offspring count with icon -->
  <circle cx="75" cy="${photoHeight + 245}" r="28" fill="rgba(56,189,248,0.2)" stroke="rgba(56,189,248,0.5)" stroke-width="2"/>
  <text x="75" y="${photoHeight + 252}" font-size="24" text-anchor="middle">🧬</text>
  <text x="115" y="${photoHeight + 240}" font-size="32" font-weight="bold" fill="white" font-family="system-ui, -apple-system, sans-serif">${offspringCount}</text>
  <text x="115" y="${photoHeight + 262}" font-size="12" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif">Offspring Sired</text>
  
  <!-- Stud Level -->
  <text x="${cardWidth - 55}" y="${photoHeight + 215}" font-size="11" fill="#94a3b8" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">Stud Level</text>
  <text x="${cardWidth - 55}" y="${photoHeight + 245}" font-size="20" font-weight="bold" fill="#38bdf8" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">${offspringCount >= 10 ? 'ELITE' : offspringCount >= 5 ? 'PROVEN' : offspringCount > 0 ? 'ACTIVE' : 'NEW'}</text>
  <rect x="${cardWidth - 195}" y="${photoHeight + 255}" width="140" height="10" rx="5" fill="#475569"/>
  <rect x="${cardWidth - 195}" y="${photoHeight + 255}" width="${Math.min(140, Math.round(offspringCount * 14))}" height="10" rx="5" fill="#38bdf8"/>
  ` : `
  <!-- Female: Egg Production -->
  <rect x="20" y="${photoHeight + 175}" width="${cardWidth - 40}" height="120" rx="16" fill="url(#eggSectionBg)" stroke="rgba(245,158,11,0.2)" stroke-width="1"/>
  <text x="45" y="${photoHeight + 203}" font-size="13" font-weight="bold" fill="#fbbf24" font-family="system-ui, -apple-system, sans-serif">⚡ EGG PRODUCTION</text>
  
  <!-- Egg icon and count -->
  <ellipse cx="75" cy="${photoHeight + 245}" rx="24" ry="30" fill="#fef3c7" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>
  <text x="115" y="${photoHeight + 240}" font-size="32" font-weight="bold" fill="white" font-family="system-ui, -apple-system, sans-serif">${totalEggs}</text>
  <text x="115" y="${photoHeight + 262}" font-size="12" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif">Total Eggs</text>
  
  <!-- Power Level -->
  <text x="${cardWidth - 55}" y="${photoHeight + 215}" font-size="11" fill="#94a3b8" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">Power Level</text>
  <text x="${cardWidth - 55}" y="${photoHeight + 245}" font-size="20" font-weight="bold" fill="#fbbf24" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">${eggPower.label}</text>
  <rect x="${cardWidth - 195}" y="${photoHeight + 255}" width="140" height="10" rx="5" fill="#475569"/>
  <rect x="${cardWidth - 195}" y="${photoHeight + 255}" width="${Math.round(eggPower.level * 1.4)}" height="10" rx="5" fill="#f59e0b"/>
  `}
  
  <!-- ATTRIBUTES ROW -->
  <g transform="translate(20, ${photoHeight + 310})">
    <!-- Rarity Attribute -->
    <rect x="0" y="0" width="${(cardWidth - 60) / 3}" height="80" rx="12" fill="${rarityInfo.color}" fill-opacity="0.2"/>
    <text x="${(cardWidth - 60) / 6}" y="35" font-size="26" text-anchor="middle">✨</text>
    <text x="${(cardWidth - 60) / 6}" y="58" font-size="12" font-weight="bold" fill="${rarityInfo.color.replace('bg-', '').includes('purple') ? '#c4b5fd' : rarityInfo.color.replace('bg-', '').includes('amber') ? '#fcd34d' : '#e2e8f0'}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${rarityInfo.label}</text>
    <text x="${(cardWidth - 60) / 6}" y="73" font-size="10" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">Rarity</text>
    
    <!-- Heritage Attribute -->
    <rect x="${(cardWidth - 60) / 3 + 10}" y="0" width="${(cardWidth - 60) / 3}" height="80" rx="12" fill="${hasPedigree ? '#059669' : '#475569'}"/>
    <text x="${(cardWidth - 60) / 2 + 10}" y="35" font-size="26" text-anchor="middle">🌳</text>
    <text x="${(cardWidth - 60) / 2 + 10}" y="58" font-size="12" font-weight="bold" fill="${hasPedigree ? '#d1fae5' : '#94a3b8'}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${hasPedigree ? 'Pedigreed' : 'Unknown'}</text>
    <text x="${(cardWidth - 60) / 2 + 10}" y="73" font-size="10" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">Heritage</text>
    
    <!-- Health Attribute -->
    <rect x="${2 * (cardWidth - 60) / 3 + 20}" y="0" width="${(cardWidth - 60) / 3}" height="80" rx="12" fill="${isHealthy ? '#16a34a' : '#475569'}"/>
    <text x="${5 * (cardWidth - 60) / 6 + 20}" y="35" font-size="26" text-anchor="middle">❤️</text>
    <text x="${5 * (cardWidth - 60) / 6 + 20}" y="58" font-size="12" font-weight="bold" fill="${isHealthy ? '#bbf7d0' : '#94a3b8'}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${isHealthy ? 'Verified' : 'Unverified'}</text>
    <text x="${5 * (cardWidth - 60) / 6 + 20}" y="73" font-size="10" fill="rgba(255,255,255,0.5)" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">Health</text>
  </g>
  
  <!-- ACHIEVEMENT BADGES ROW -->
  ${achievementBadges.length > 0 ? `
  <g transform="translate(30, ${photoHeight + 405})">
    ${achievementBadges.slice(0, 3).map((badge, i) => renderBadge(i * 155, 0, badge.emoji, badge.label, badge.color)).join('')}
  </g>
  ` : ''}
  
  <!-- CLIMATE/TRAIT BADGES ROW -->
  ${climateBadges.length > 0 ? `
  <g transform="translate(30, ${photoHeight + (achievementBadges.length > 0 ? 440 : 405)})">
    ${climateBadges.slice(0, 4).map((badge, i) => renderBadge(i * 130, 0, badge.emoji, badge.label, badge.color)).join('')}
  </g>
  ` : ''}
  
  <!-- INFO BADGES (Age, Weight, Sex) -->
  <g transform="translate(30, ${photoHeight + (achievementBadges.length > 0 && climateBadges.length > 0 ? 480 : achievementBadges.length > 0 || climateBadges.length > 0 ? 445 : 405)})">
    ${age ? `
    <rect x="0" y="0" width="${age.length * 9 + 40}" height="28" rx="14" fill="rgba(71,85,105,0.6)"/>
    <text x="18" y="19" font-size="13" fill="white" font-family="system-ui, -apple-system, sans-serif">🎂 ${escapeXml(age)}</text>
    ` : ''}
    ${weightLbs ? `
    <rect x="${age ? age.length * 9 + 50 : 0}" y="0" width="${weightLbs.length * 9 + 35}" height="28" rx="14" fill="rgba(71,85,105,0.6)"/>
    <text x="${age ? age.length * 9 + 68 : 18}" y="19" font-size="13" fill="white" font-family="system-ui, -apple-system, sans-serif">⚖️ ${weightLbs}</text>
    ` : ''}
    <rect x="${cardWidth - 160}" y="0" width="100" height="28" rx="14" fill="${isMale ? 'rgba(56,189,248,0.3)' : 'rgba(244,114,182,0.3)'}"/>
    <text x="${cardWidth - 110}" y="19" font-size="13" fill="${isMale ? '#38bdf8' : '#f472b6'}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${sexInfo.symbol} ${sexInfo.label}</text>
  </g>
  
  <!-- FOOTER -->
  <line x1="30" y1="${cardHeight - 60}" x2="${cardWidth - 30}" y2="${cardHeight - 60}" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
  <text x="40" y="${cardHeight - 30}" font-size="16" fill="#64748b" font-family="system-ui, -apple-system, sans-serif">🐔 BirdBrain Farm Hub</text>
  <text x="${cardWidth - 40}" y="${cardHeight - 30}" font-size="14" fill="#475569" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">${escapeXml(farmName)}</text>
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
