/**
 * Pre-build script: fetches the dynamic sitemap from the backend
 * and writes it to public/sitemap.xml so it's served as a static file.
 */

const SITEMAP_URL =
  'https://wkejamocxfgqqtqwgpby.supabase.co/functions/v1/sitemap';

const OUTPUT_PATH = new URL('../public/sitemap.xml', import.meta.url);

async function generate() {
  try {
    const res = await fetch(SITEMAP_URL, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    if (!xml.includes('<urlset')) throw new Error('Response is not valid sitemap XML');

    const { writeFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    writeFileSync(fileURLToPath(OUTPUT_PATH), xml, 'utf-8');
    console.log('✅ Sitemap written to public/sitemap.xml');
  } catch (err) {
    console.warn('⚠️  Could not fetch sitemap, keeping existing file:', err.message);
    // Don't fail the build — keep whatever sitemap.xml already exists
  }
}

generate();
