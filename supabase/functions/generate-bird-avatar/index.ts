import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { farmId, birdName, breedName, speciesGroup, colorDescription, sex, traits } = await req.json();
    
    console.log("Generating avatar for bird:", { farmId, birdName, breedName, speciesGroup, colorDescription, sex });

    if (!speciesGroup) {
      return new Response(
        JSON.stringify({ error: "Species group is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!farmId) {
      return new Response(
        JSON.stringify({ error: "Farm ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "API key not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase client with service role for storage upload
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("Supabase configuration missing");
      return new Response(
        JSON.stringify({ error: "Storage configuration error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Build a descriptive prompt for the cartoon avatar
    const characterDetails = [
      speciesGroup.toLowerCase(),
      breedName ? `${breedName} breed` : null,
      colorDescription ? `with ${colorDescription} coloring` : null,
      sex && sex !== 'unknown' ? `(${sex})` : null,
      traits ? `with a ${traits} personality` : null,
    ].filter(Boolean).join(", ");

    const prompt = `Create a cute, fun cartoon avatar of a ${characterDetails}. 
Style: Friendly cartoon character style, similar to a mascot or social media profile picture.
The bird should be the main focus, shown from a 3/4 angle with expressive eyes and a cheerful demeanor.
Background: Simple, clean gradient or solid color that complements the bird's coloring.
Art style: Vector-like illustration with clean lines, vibrant but natural colors.
${birdName ? `This bird's name is "${birdName}" - give it personality!` : ''}
Ultra high resolution, professional illustration quality.`;

    console.log("Sending prompt to AI:", prompt);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: "Failed to generate image" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    console.log("AI response received");

    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    
    if (!imageUrl) {
      console.error("No image in response:", JSON.stringify(data));
      return new Response(
        JSON.stringify({ error: "No image generated" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract base64 data and upload to storage
    console.log("Uploading image to storage...");
    
    // Remove data URL prefix if present
    const base64Data = imageUrl.includes(',') ? imageUrl.split(',')[1] : imageUrl;
    
    // Decode base64 to binary
    const imageBytes = decode(base64Data);
    
    // Generate unique filename
    const fileName = `${farmId}/ai-avatar-${crypto.randomUUID()}.png`;
    
    // Upload to Supabase Storage
    const { error: uploadError } = await supabaseAdmin.storage
      .from('bird-profile-photos')
      .upload(fileName, imageBytes, { 
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return new Response(
        JSON.stringify({ error: "Failed to save image to storage" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get the public URL
    const { data: { publicUrl } } = supabaseAdmin.storage
      .from('bird-profile-photos')
      .getPublicUrl(fileName);

    console.log("Image uploaded successfully:", publicUrl);

    // Return the permanent public URL (not base64)
    return new Response(
      JSON.stringify({ 
        success: true, 
        imageUrl: publicUrl,
        message: "Avatar generated and saved successfully" 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in generate-bird-avatar:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
