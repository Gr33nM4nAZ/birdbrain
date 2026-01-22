import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/xml",
};

const BASE_URL = "https://birdbrain.site";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // Static public routes
    const staticRoutes = [
      { loc: "/", priority: "1.0", changefreq: "weekly" },
      { loc: "/encyclopedia", priority: "0.9", changefreq: "weekly" },
      { loc: "/tips", priority: "0.9", changefreq: "weekly" },
      { loc: "/research/birds", priority: "0.8", changefreq: "daily" },
      { loc: "/founding-testers", priority: "0.7", changefreq: "monthly" },
      { loc: "/apply", priority: "0.7", changefreq: "monthly" },
      { loc: "/terms", priority: "0.3", changefreq: "yearly" },
      { loc: "/privacy", priority: "0.3", changefreq: "yearly" },
    ];

    // Fetch all published tips
    const { data: tips } = await supabase
      .from("poultry_tips")
      .select("slug, updated_at")
      .eq("is_published", true);

    // Fetch all breeds
    const { data: breeds } = await supabase
      .from("global_breeds")
      .select("slug, updated_at");

    // Fetch public indexable birds (opt-in research profiles)
    const { data: publicBirds } = await supabase
      .from("farm_birds")
      .select("public_slug, updated_at")
      .eq("is_public_indexable", true)
      .eq("is_publicly_shareable", true)
      .not("public_slug", "is", null);

    // Fetch public indexable flocks (opt-in research profiles)
    const { data: publicFlocks } = await supabase
      .from("flocks")
      .select("public_slug, updated_at")
      .eq("is_public_indexable", true)
      .eq("is_publicly_shareable", true)
      .not("public_slug", "is", null);

    // Build XML
    const today = new Date().toISOString().split("T")[0];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`;

    // Add static routes
    for (const route of staticRoutes) {
      xml += `  <url>
    <loc>${BASE_URL}${route.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>
`;
    }

    // Add tip pages
    if (tips) {
      for (const tip of tips) {
        const lastmod = tip.updated_at ? tip.updated_at.split("T")[0] : today;
        xml += `  <url>
    <loc>${BASE_URL}/tips/${tip.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
`;
      }
    }

    // Add breed pages
    if (breeds) {
      for (const breed of breeds) {
        const lastmod = breed.updated_at ? breed.updated_at.split("T")[0] : today;
        xml += `  <url>
    <loc>${BASE_URL}/breeds/${breed.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
`;
      }
    }

    // Add public bird research profiles
    if (publicBirds) {
      for (const bird of publicBirds) {
        const lastmod = bird.updated_at ? bird.updated_at.split("T")[0] : today;
        xml += `  <url>
    <loc>${BASE_URL}/birds/${bird.public_slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>
`;
      }
    }

    // Add public flock research profiles
    if (publicFlocks) {
      for (const flock of publicFlocks) {
        const lastmod = flock.updated_at ? flock.updated_at.split("T")[0] : today;
        xml += `  <url>
    <loc>${BASE_URL}/flocks/${flock.public_slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>
`;
      }
    }

    xml += `</urlset>`;

    return new Response(xml, {
      headers: corsHeaders,
    });
  } catch (error) {
    console.error("Sitemap generation error:", error);
    return new Response("Error generating sitemap", { status: 500 });
  }
});
