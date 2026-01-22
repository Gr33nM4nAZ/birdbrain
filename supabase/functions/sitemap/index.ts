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

    xml += `</urlset>`;

    return new Response(xml, {
      headers: corsHeaders,
    });
  } catch (error) {
    console.error("Sitemap generation error:", error);
    return new Response("Error generating sitemap", { status: 500 });
  }
});
