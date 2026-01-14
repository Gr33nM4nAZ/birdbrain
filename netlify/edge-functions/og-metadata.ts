// Netlify Edge Function for Social Media OG Meta Tag Injection
// This intercepts /share/bird/:token and /share/flock/:token URLs
// Returns OG meta tags for crawlers, passes through normal users to React SPA

const SUPABASE_URL = 'https://lvhgdxqdnkwszphwtrvu.supabase.co';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || '';

// Canonical domain for all share URLs - HARDCODED
const CANONICAL_DOMAIN = 'https://birdbrain.cloud';

// Social media crawler user agents
const CRAWLERS = [
  'facebookexternalhit',
  'Facebot',
  'Twitterbot',
  'LinkedInBot',
  'WhatsApp',
  'Slackbot',
  'TelegramBot',
  'Pinterest',
  'Discordbot',
  'Googlebot',
  'bingbot',
];

interface BirdData {
  display_name: string | null;
  sex: string;
  current_status: string;
  eggs_total_lifetime: number | null;
  farm_breed: {
    local_name: string | null;
    global_breed: {
      common_name: string;
      conservation_status: string | null;
      egg_shell_color: string | null;
    } | null;
  } | null;
  farm: {
    farm_name: string;
  } | null;
  bird_profile_media: {
    storage_url: string;
    is_primary: boolean;
  }[] | null;
}

interface FlockData {
  name: string;
  purpose: string | null;
  primary_species_group: string | null;
  farm: {
    farm_name: string;
  } | null;
  flock_media: {
    storage_url: string;
    is_primary: boolean;
  }[] | null;
}

function getRarityLabel(conservationStatus: string | null): string {
  switch (conservationStatus?.toLowerCase()) {
    case 'critical': return 'Legendary';
    case 'threatened': return 'Epic';
    case 'watch': return 'Rare';
    case 'recovering': return 'Uncommon';
    default: return 'Common';
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default async (request: Request, context: { next: () => Promise<Response> }) => {
  const url = new URL(request.url);
  const userAgent = request.headers.get('user-agent') || '';
  
  // Check if this is a social media crawler
  const isCrawler = CRAWLERS.some(bot => 
    userAgent.toLowerCase().includes(bot.toLowerCase())
  );
  
  // If not a crawler, pass through to React SPA
  if (!isCrawler) {
    return context.next();
  }
  
  console.log(`[og-metadata] Crawler detected: ${userAgent.substring(0, 50)}...`);
  
  // Parse the share URL: /share/bird/{token} or /share/flock/{token}
  const pathParts = url.pathname.split('/').filter(Boolean);
  // pathParts = ['share', 'bird', 'token'] or ['share', 'flock', 'token']
  
  if (pathParts.length < 3 || pathParts[0] !== 'share') {
    console.log('[og-metadata] Invalid path, passing through');
    return context.next();
  }
  
  const type = pathParts[1]; // 'bird' or 'flock'
  const token = pathParts[2]; // share_token UUID
  
  if (!['bird', 'flock'].includes(type) || !token) {
    console.log('[og-metadata] Invalid type or missing token');
    return context.next();
  }
  
  console.log(`[og-metadata] Fetching ${type} with token: ${token}`);
  
  try {
    let title = 'BirdBrain Farm Hub';
    let description = 'Check out this profile on BirdBrain Farm Hub!';
    // Default fallback image - use canonical domain
    let imageUrl = `${CANONICAL_DOMAIN}/birdbrain-logo.png`;
    // Canonical URL always uses birdbrain.cloud
    const canonicalUrl = `${CANONICAL_DOMAIN}/share/${type}/${token}`;
    
    // Fetch data from Supabase
    if (type === 'bird') {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/farm_birds?share_token=eq.${token}&is_publicly_shareable=eq.true&select=display_name,sex,current_status,eggs_total_lifetime,farm_breed(local_name,global_breed(common_name,conservation_status,egg_shell_color)),farm:farms(farm_name),bird_profile_media(storage_url,is_primary)`,
        {
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          },
        }
      );
      
      if (response.ok) {
        const birds: BirdData[] = await response.json();
        const bird = birds[0];
        
        if (bird) {
          const birdName = bird.display_name || 'Unnamed Bird';
          const breedName = bird.farm_breed?.global_breed?.common_name || bird.farm_breed?.local_name || 'Unknown Breed';
          const farmName = bird.farm?.farm_name || 'BirdBrain Farm';
          const rarity = getRarityLabel(bird.farm_breed?.global_breed?.conservation_status);
          const eggColor = bird.farm_breed?.global_breed?.egg_shell_color || '';
          
          title = `${escapeHtml(birdName)} the ${escapeHtml(breedName)} - BirdBrain Farm Hub`;
          description = `Check out this ${rarity} bird from ${escapeHtml(farmName)}!${eggColor ? ` Lays ${eggColor.toLowerCase()} eggs.` : ''}${bird.eggs_total_lifetime ? ` ${bird.eggs_total_lifetime} eggs lifetime.` : ''}`;
          
          // Use trading card generator with FULL Supabase URL
          imageUrl = `${SUPABASE_URL}/functions/v1/generate-card-image?token=${token}&type=bird`;
        }
      }
    } else if (type === 'flock') {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/flocks?share_token=eq.${token}&is_publicly_shareable=eq.true&select=name,purpose,primary_species_group,farm:farms(farm_name),flock_media(storage_url,is_primary)`,
        {
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          },
        }
      );
      
      if (response.ok) {
        const flocks: FlockData[] = await response.json();
        const flock = flocks[0];
        
        if (flock) {
          const flockName = flock.name;
          const farmName = flock.farm?.farm_name || 'BirdBrain Farm';
          const species = flock.primary_species_group || 'Mixed';
          const purpose = flock.purpose || 'General';
          
          title = `${escapeHtml(flockName)} - BirdBrain Farm Hub`;
          description = `A ${escapeHtml(species)} flock from ${escapeHtml(farmName)}. Purpose: ${escapeHtml(purpose)}.`;
          
          // Get primary flock image
          const primaryMedia = flock.flock_media?.find(m => m.is_primary);
          if (primaryMedia?.storage_url) {
            imageUrl = primaryMedia.storage_url;
          }
        }
      }
    }
    
    console.log(`[og-metadata] Returning OG tags - Title: ${title.substring(0, 50)}...`);
    console.log(`[og-metadata] Image URL: ${imageUrl}`);
    console.log(`[og-metadata] Canonical URL: ${canonicalUrl}`);
    
    // Return STATIC HTML with OG meta tags for crawlers
    // NO REFRESH REDIRECT - crawlers must see static content only
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  
  <!-- Primary Meta Tags -->
  <title>${title}</title>
  <meta name="title" content="${title}">
  <meta name="description" content="${description}">
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="BirdBrain Farm Hub">
  
  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${escapeHtml(canonicalUrl)}">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
</head>
<body></body>
</html>`;
    
    // Return immediately - do NOT fall through to SPA
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300', // Cache for 5 minutes
      },
    });
    
  } catch (error) {
    console.error('[og-metadata] Error:', error);
    // On error, pass through to React SPA
    return context.next();
  }
};
