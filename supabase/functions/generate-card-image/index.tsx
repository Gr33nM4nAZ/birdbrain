/** @jsxImportSource https://esm.sh/react@18.2.0 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import React from 'https://esm.sh/react@18.2.0'
import { ImageResponse } from 'https://deno.land/x/og_edge/mod.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Helper: Get rarity info based on conservation status
function getRarityInfo(conservationStatus: string | null): { label: string; bgColor: string; textColor: string } {
  switch (conservationStatus?.toLowerCase()) {
    case 'threatened':
    case 'critical':
      return { label: 'LEGENDARY', bgColor: '#7c3aed', textColor: '#f5f3ff' }
    case 'watch':
      return { label: 'RARE', bgColor: '#f59e0b', textColor: '#fffbeb' }
    case 'recovering':
      return { label: 'UNCOMMON', bgColor: '#64748b', textColor: '#f8fafc' }
    default:
      return { label: 'COMMON', bgColor: '#f97316', textColor: '#fff7ed' }
  }
}

// Helper: Get egg power level
function getEggPower(eggSize: string | null): { level: number; label: string } {
  switch (eggSize?.toLowerCase()) {
    case 'jumbo': return { level: 100, label: 'JUMBO' }
    case 'extra large': return { level: 85, label: 'XL' }
    case 'large': return { level: 70, label: 'LARGE' }
    case 'medium': return { level: 50, label: 'MED' }
    case 'small': return { level: 30, label: 'SMALL' }
    default: return { level: 0, label: 'N/A' }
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
function getSexInfo(sex: string): { icon: string; label: string; color: string } {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return { icon: '♂', label: 'Male', color: '#3b82f6' }
    case 'female': case 'f': return { icon: '♀', label: 'Female', color: '#ec4899' }
    default: return { icon: '?', label: 'Unknown', color: '#94a3b8' }
  }
}

// Helper: Get band color hex
function getBandColor(bandColor: string | null): string {
  const colors: Record<string, string> = {
    red: '#ef4444', blue: '#3b82f6', green: '#22c55e', yellow: '#eab308',
    orange: '#f97316', purple: '#a855f7', pink: '#ec4899', black: '#1f2937',
    white: '#ffffff', silver: '#9ca3af', gold: '#eab308'
  }
  return bandColor ? colors[bandColor.toLowerCase()] || '#9ca3af' : '#9ca3af'
}

// Helper: Get egg color for display
function getEggDisplayColor(eggColor: string | null): string {
  const colors: Record<string, string> = {
    white: '#fefefe', cream: '#fef3c7', brown: '#a16207', 'light brown': '#d97706',
    'dark brown': '#78350f', 'chocolate': '#451a03', blue: '#7dd3fc', green: '#86efac',
    olive: '#84cc16', pink: '#fbcfe8', speckled: '#d6d3d1', 'terra cotta': '#c2410c',
    'dark terra cotta': '#9a3412'
  }
  return eggColor ? colors[eggColor.toLowerCase()] || '#fef3c7' : '#fef3c7'
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const token = url.searchParams.get('token')
    const type = url.searchParams.get('type') || 'bird'
    const noCache = url.searchParams.get('nocache') === 'true'

    if (!token) {
      return new Response('Missing token parameter', { status: 400, headers: corsHeaders })
    }

    console.log(`Generating card image for ${type} with token: ${token}`)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Check cache first (unless nocache is set)
    const cacheKey = `${type}/${token}.png`
    if (!noCache) {
      const { data: existingFile } = await supabase.storage
        .from('share_previews')
        .list(type, { search: `${token}.png` })
      
      if (existingFile && existingFile.length > 0) {
        const { data: publicUrl } = supabase.storage
          .from('share_previews')
          .getPublicUrl(cacheKey)
        
        if (publicUrl?.publicUrl) {
          console.log(`Cache hit for ${cacheKey}`)
          return new Response(null, {
            status: 302,
            headers: { ...corsHeaders, 'Location': publicUrl.publicUrl }
          })
        }
      }
    }

    // Fetch bird data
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
            eggs_per_year_estimate, beginner_friendly, child_friendly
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
    const eggColor = globalBreed?.egg_shell_color
    const eggSize = globalBreed?.egg_size || farmBreed?.egg_size
    const conservationStatus = globalBreed?.conservation_status
    const eggsPerYear = globalBreed?.eggs_per_year_estimate || farmBreed?.eggs_per_year_estimate
    const age = formatAge(bird.hatch_date)
    const sexInfo = getSexInfo(bird.sex)
    const rarityInfo = getRarityInfo(conservationStatus)
    const eggPower = getEggPower(eggSize)
    const hasPedigree = !!(bird.pedigree_dam_bird_id || bird.pedigree_sire_bird_id)
    const isHealthy = bird.health_status?.toLowerCase() === 'healthy'
    const bandColorHex = getBandColor(bird.band_color)
    const eggColorHex = getEggDisplayColor(eggColor)
    const isTopProducer = (bird.eggs_total_lifetime || 0) > 200

    console.log(`Generating card for: ${birdName} (${breedName}) from ${farmName}`)

    // Generate the trading card image using satori
    return new ImageResponse(
      (
        <div
          style={{
            width: '1200px',
            height: '630px',
            display: 'flex',
            background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 50%, #1e293b 100%)',
            padding: '24px',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          {/* Card Container */}
          <div
            style={{
              display: 'flex',
              width: '100%',
              height: '100%',
              background: 'linear-gradient(145deg, #334155 0%, #1e293b 100%)',
              borderRadius: '24px',
              border: `4px solid ${rarityInfo.bgColor}`,
              overflow: 'hidden',
            }}
          >
            {/* Left Side - Photo */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                width: '50%',
                height: '100%',
                position: 'relative',
              }}
            >
              {/* Photo Container */}
              <div
                style={{
                  display: 'flex',
                  width: '100%',
                  height: '100%',
                  background: photoUrl ? 'transparent' : 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <span style={{ fontSize: '120px' }}>🐔</span>
                )}
                
                {/* Band color indicator */}
                {bird.band_color && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '16px',
                      left: '16px',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: bandColorHex,
                      border: '3px solid white',
                    }}
                  />
                )}
                
                {/* Gradient Overlay for text */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '0',
                    left: '0',
                    right: '0',
                    height: '50%',
                    background: 'linear-gradient(to top, rgba(15,23,42,0.95) 0%, transparent 100%)',
                    display: 'flex',
                    alignItems: 'flex-end',
                    padding: '24px',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '36px', fontWeight: 'bold', color: 'white' }}>
                      {birdName}
                    </span>
                    <span style={{ fontSize: '20px', color: '#94a3b8' }}>
                      {breedName}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side - Stats */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                width: '50%',
                height: '100%',
                padding: '24px',
                gap: '16px',
              }}
            >
              {/* Rarity Badge */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 16px',
                    background: rarityInfo.bgColor,
                    borderRadius: '999px',
                  }}
                >
                  <span style={{ fontSize: '14px', fontWeight: 'bold', color: rarityInfo.textColor, letterSpacing: '0.1em' }}>
                    {rarityInfo.label}
                  </span>
                </div>
              </div>

              {/* Egg Production Section */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  background: 'rgba(245,158,11,0.15)',
                  borderRadius: '16px',
                  padding: '20px',
                  border: '1px solid rgba(245,158,11,0.3)',
                }}
              >
                <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#fbbf24', marginBottom: '12px' }}>
                  ⚡ EGG PRODUCTION
                </span>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: '48px',
                        height: '60px',
                        background: eggColorHex,
                        borderRadius: '50%',
                        border: '2px solid rgba(255,255,255,0.3)',
                      }}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '32px', fontWeight: 'bold', color: 'white' }}>
                        {bird.eggs_total_lifetime || 0}
                      </span>
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>Total Eggs</span>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>Power Level</span>
                    <span style={{ fontSize: '24px', fontWeight: 'bold', color: '#fbbf24' }}>{eggPower.label}</span>
                    <div style={{ display: 'flex', width: '120px', height: '12px', background: '#475569', borderRadius: '6px', overflow: 'hidden', marginTop: '4px' }}>
                      <div style={{ width: `${eggPower.level}%`, height: '100%', background: 'linear-gradient(90deg, #f59e0b, #f97316)', borderRadius: '6px' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Attributes Grid */}
              <div style={{ display: 'flex', gap: '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    flex: 1,
                    padding: '16px 8px',
                    background: hasPedigree ? '#059669' : '#475569',
                    borderRadius: '12px',
                  }}
                >
                  <span style={{ fontSize: '24px' }}>🌳</span>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: hasPedigree ? '#d1fae5' : '#94a3b8', marginTop: '4px' }}>
                    {hasPedigree ? 'Pedigreed' : 'Unknown'}
                  </span>
                  <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>Heritage</span>
                </div>
                
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    flex: 1,
                    padding: '16px 8px',
                    background: isHealthy ? '#16a34a' : '#475569',
                    borderRadius: '12px',
                  }}
                >
                  <span style={{ fontSize: '24px' }}>❤️</span>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: isHealthy ? '#bbf7d0' : '#94a3b8', marginTop: '4px' }}>
                    {isHealthy ? 'Verified' : 'Unverified'}
                  </span>
                  <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>Health</span>
                </div>
                
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    flex: 1,
                    padding: '16px 8px',
                    background: '#475569',
                    borderRadius: '12px',
                  }}
                >
                  <span style={{ fontSize: '24px', color: sexInfo.color }}>{sexInfo.icon}</span>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#e2e8f0', marginTop: '4px' }}>
                    {sexInfo.label}
                  </span>
                  <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>Sex</span>
                </div>
              </div>

              {/* Badges Row */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {bird.is_layer && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: 'rgba(245,158,11,0.2)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '999px' }}>
                    <span style={{ fontSize: '14px' }}>🥚</span>
                    <span style={{ fontSize: '12px', color: '#fcd34d' }}>Active Layer</span>
                  </div>
                )}
                {isTopProducer && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: '#f97316', borderRadius: '999px' }}>
                    <span style={{ fontSize: '14px' }}>🔥</span>
                    <span style={{ fontSize: '12px', color: 'white' }}>Top Producer</span>
                  </div>
                )}
                {age && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: 'rgba(71,85,105,0.5)', borderRadius: '999px' }}>
                    <span style={{ fontSize: '14px' }}>🎂</span>
                    <span style={{ fontSize: '12px', color: '#e2e8f0' }}>{age}</span>
                  </div>
                )}
                {bird.current_weight_kg && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: 'rgba(71,85,105,0.5)', borderRadius: '999px' }}>
                    <span style={{ fontSize: '14px' }}>⚖️</span>
                    <span style={{ fontSize: '12px', color: '#e2e8f0' }}>{bird.current_weight_kg} kg</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 'auto',
                  paddingTop: '16px',
                  borderTop: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <span style={{ fontSize: '12px', color: '#64748b' }}>🐔 BirdBrain Farm Hub</span>
                <span style={{ fontSize: '12px', color: '#475569' }}>{farmName}</span>
              </div>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    )
  } catch (error) {
    console.error('Error generating card image:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
}

Deno.serve(handler)
