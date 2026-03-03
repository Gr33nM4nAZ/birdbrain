import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { photoUrl, breedName, speciesGroup, displayName, sex, colorDescription, notes, style, birdId, farmId, eggShellColor } = await req.json();

    if (!photoUrl || !birdId || !farmId) {
      return new Response(JSON.stringify({ error: "Missing required fields: photoUrl, birdId, farmId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify user has farm access
    const { data: access } = await supabase.rpc("user_has_farm_access", { _farm_id: farmId });
    if (!access) {
      return new Response(JSON.stringify({ error: "No access to this farm" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const styleMap: Record<string, string> = {
      watercolor: "a beautiful watercolor painting style with soft, flowing colors and gentle brush strokes",
      cartoon: "a fun cartoon illustration style with bold outlines, bright colors, and expressive features",
      storybook: "a warm storybook illustration style, like a classic children's book with rich textures and cozy details",
      pixel: "a charming pixel art style with a retro 16-bit game aesthetic, clean pixels and vibrant colors",
    };

    const styleDesc = styleMap[style || "watercolor"] || styleMap.watercolor;
    const species = speciesGroup || "chicken";
    const breed = breedName || "bird";
    const birdName = displayName || "";
    const birdSex = sex || "";
    const coloring = colorDescription || "";
    const personality = notes || "";

    // Build a rich, detailed prompt for full-body character illustrations
    let promptParts = [`Create a FULL-BODY character illustration of`];
    if (birdName) promptParts.push(`${birdName},`);
    if (birdSex) promptParts.push(`a ${birdSex}`);
    promptParts.push(`${breed} ${species} in ${styleDesc}.`);
    promptParts.push(`Show the COMPLETE bird from head to feet — include head, comb/crest, beak, full body, both wings, tail feathers, legs, and feet. The bird should be standing in a natural pose on a simple flat ground, facing slightly to the side so the full body shape is visible.`);
    if (coloring) promptParts.push(`The bird has ${coloring}.`);
    if (personality) promptParts.push(`This bird's personality is: ${personality}. Make the bird's expression, posture, and body language strongly reflect this personality. For example if the name suggests a theme (like "Robot Chicken"), incorporate that theme into the illustration creatively.`);
    if (birdName) promptParts.push(`The bird's name is "${birdName}" — use the name as creative inspiration for the character's look and attitude.`);
    if (eggShellColor) promptParts.push(`This bird lays ${eggShellColor} eggs — this is part of its breed identity.`);
    promptParts.push(`CRITICAL — Accurately reproduce these physical traits from the reference photo:
- EYE COLOR: Match the exact eye color visible in the photo (red, yellow, orange, etc.). Do NOT change or invent eye colors.
- COMB/WATTLE: Match the shape, size, and color of the comb and wattles.
- FEATHER PATTERN & COLORING: Preserve the exact plumage pattern, markings, and color distribution.
- LEG/FEET COLOR: Match the leg and foot color from the photo.
- BEAK COLOR & SHAPE: Preserve beak color and proportions.
- BODY PROPORTIONS: Maintain the bird's actual build (stocky vs. lean, large vs. bantam).
The illustration must look like a stylized version of THIS SPECIFIC bird, not a generic breed representative. Every distinguishing feature visible in the reference photo must carry over into the illustration. These characters will interact with each other on a virtual farm. Do NOT include any text, labels, or circular frames. Do NOT crop to just the head — show the ENTIRE bird body.`);

    const prompt = promptParts.join(" ");

    console.log(`Generating ${style || 'watercolor'} illustration for bird ${birdId}`);

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: photoUrl } },
            ],
          },
        ],
        modalities: ["image", "text"],
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);

      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: "Failed to generate illustration" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const imageDataUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageDataUrl) {
      console.error("No image in AI response:", JSON.stringify(aiData).slice(0, 500));
      return new Response(JSON.stringify({ error: "AI did not return an image. Try a different photo or style." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Extract base64 data and upload to storage
    const base64Match = imageDataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!base64Match) {
      return new Response(JSON.stringify({ error: "Invalid image format from AI" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const imageFormat = base64Match[1];
    const base64Data = base64Match[2];
    const binaryData = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));

    const filePath = `${farmId}/${birdId}_${style || "watercolor"}_${Date.now()}.${imageFormat}`;

    // Use service role for storage upload
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminSupabase = createClient(supabaseUrl, serviceRoleKey);

    const { error: uploadError } = await adminSupabase.storage
      .from("bird-illustrations")
      .upload(filePath, binaryData, {
        contentType: `image/${imageFormat}`,
        upsert: true,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return new Response(JSON.stringify({ error: "Failed to save illustration" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: publicUrlData } = adminSupabase.storage
      .from("bird-illustrations")
      .getPublicUrl(filePath);

    const illustrationUrl = publicUrlData.publicUrl;

    // Update the bird record (skip for pending birds being added)
    if (birdId && birdId !== "pending") {
      const { error: updateError } = await supabase
        .from("farm_birds")
        .update({
          illustration_url: illustrationUrl,
          illustration_style: style || "watercolor",
        })
        .eq("id", birdId)
        .eq("farm_id", farmId);

      if (updateError) {
        console.error("Bird update error:", updateError);
      }

      // bird_profile_media is managed by the form save flow via onIllustrationGenerated callback
      // No duplicate insert here — the local photos array is the single source of truth
    }

    console.log(`Illustration generated and saved for bird ${birdId}: ${illustrationUrl}`);

    return new Response(
      JSON.stringify({ illustrationUrl, style: style || "watercolor" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("generate-bird-illustration error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
