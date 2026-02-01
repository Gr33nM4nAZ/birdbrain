import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface EggCommand {
  action: "collect" | "query" | "unknown";
  count?: number;
  color?: string;
  destination?: "sale" | "incubation" | "farm_consumption";
  query?: string;
}

interface ParseResponse {
  commands: EggCommand[];
  isQuery: boolean;
  queryResponse?: string;
}

const SYSTEM_PROMPT = `You are BirdBrain's egg collection voice assistant. Parse voice commands into structured JSON actions.

IMPORTANT: Return ONLY valid JSON, no markdown, no explanation.

For egg collection commands, return:
{
  "commands": [
    {
      "action": "collect",
      "count": 3,
      "color": "Brown",
      "destination": "sale"
    }
  ],
  "isQuery": false
}

For queries about farm data, return:
{
  "commands": [],
  "isQuery": true,
  "queryResponse": "I'll need to check your farm data to answer that."
}

Available egg colors: White, Cream, Brown, Light Brown, Dark Brown, Blue, Blue-Green, Green, Olive, Pink-Tinted, Speckled

Destinations:
- "sale" (default) - eggs for selling, phrases: "for sale", "to sell", "selling"
- "incubation" - eggs for hatching, phrases: "for hatching", "to hatch", "incubate", "for incubation"
- "farm_consumption" - eggs for home use, phrases: "for home", "for us", "for the house", "personal", "keep", "farm use", "home use"

Examples:
- "three brown for sale, one blue for hatching" → 2 commands: 3 Brown (sale), 1 Blue (incubation)
- "two white eggs" → 1 command: 2 White (sale - default)
- "five olive for home" → 1 command: 5 Olive (farm_consumption)
- "got three browns and a blue one, put the blue in the incubator" → 2 commands: 3 Brown (sale), 1 Blue (incubation)
- "all the whites are for us, sell the rest" → This is ambiguous without knowing "the rest", return isQuery: true

Be smart about natural language. Map synonyms: tan→Brown, beige→Cream, chocolate→Dark Brown, teal→Blue-Green, mint→Green.
Number words: one=1, two=2, three=3, four=4, five=5, six=6, seven=7, eight=8, nine=9, ten=10, eleven=11, twelve=12, a/an=1`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const PERPLEXITY_API_KEY = Deno.env.get("PERPLEXITY_API_KEY");
    if (!PERPLEXITY_API_KEY) {
      throw new Error("PERPLEXITY_API_KEY is not configured");
    }

    const { transcript, availableColors } = await req.json();
    
    if (!transcript || typeof transcript !== "string") {
      return new Response(
        JSON.stringify({ error: "transcript is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[parse-egg-command] Parsing transcript:", transcript);
    console.log("[parse-egg-command] Available colors:", availableColors);

    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${PERPLEXITY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "sonar",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { 
            role: "user", 
            content: `Parse this voice command: "${transcript}"${availableColors ? `\n\nAvailable colors on this farm: ${availableColors.join(", ")}` : ""}` 
          }
        ],
        temperature: 0.1, // Low temperature for consistent parsing
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[parse-egg-command] Perplexity API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`Perplexity API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("No content in Perplexity response");
    }

    console.log("[parse-egg-command] Raw response:", content);

    // Parse the JSON response
    let parsed: ParseResponse;
    try {
      // Try to extract JSON from potential markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, content];
      const jsonStr = jsonMatch[1]?.trim() || content.trim();
      parsed = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error("[parse-egg-command] JSON parse error:", parseError);
      // Return empty commands if parsing fails
      parsed = { commands: [], isQuery: false };
    }

    console.log("[parse-egg-command] Parsed result:", parsed);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[parse-egg-command] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
