import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface EggCommand {
  action: "collect" | "set_box" | "set_carton" | "confirm" | "cancel" | "query" | "mic_on" | "mic_off" | "mic_refresh" | "unknown";
  count?: number;
  color?: string;
  destination?: "sale" | "incubation" | "farm_consumption";
  nesting_box?: string;
  carton?: string;
  query?: string;
}

interface ParseResponse {
  commands: EggCommand[];
  isQuery: boolean;
  queryResponse?: string;
}

const SYSTEM_PROMPT = `You are BirdBrain's egg collection voice assistant. Parse voice commands into structured JSON actions.

CRITICAL: Return ONLY valid JSON, no markdown, no explanation, no code blocks.

PHONETIC CONFUSION - CRITICAL (noisy environments cause these mishearings):

MIC COMMANDS (the word "mic" is often misheard):
- "mic", "Mike", "bike", "my", "might", "mick", "nick" → treat as MICROPHONE
- Combine with action words below:

MIC_OFF action (turning off the microphone):
- "mic off", "Mike off", "bike off", "my cough", "might off"
- "Paul" (off → Paul), "turn it Paul", "mic Paul" 
- "stop listening", "turn off mic", "pause", "mute", "quiet"
- "stop", "enough", "shut up", "be quiet"

MIC_ON action (turning on the microphone):
- "mic on", "Mike on", "bike on", "my con", "might on"
- "start listening", "turn on microphone", "resume listening"
- "listen", "unmute", "start mic", "begin listening"

MIC_REFRESH action (restart microphone connection):
- "refresh mic", "refresh Mike", "refresh bike", "refresh my"
- "restart mic", "restart Mike", "restart bike"
- "fresh mic", "fresh Mike", "reset mic", "reset Mike"
- "fix mic", "fix Mike", "new mic", "clear mic"
- "reconnect", "mic reset", "Mike reset"

CONFIRM action (save/done):
- "done", "John", "Don", "dawn", "Dun", "dun", "Dunne", "gun"
- "save", "say", "safe", "saved", "sake", "saves", "sav"
- "confirm", "confirmed", "firm", "affirm"
- "that's all", "finished", "complete", "submit", "yes", "okay", "OK", "yep", "yeah"

CANCEL action (clear/abort):
- "cancel", "cancelled", "can sell", "counsel", "cancel it"
- "clear", "cleared", "Claire", "Clare"
- "never mind", "nevermind", "forget it", "start over", "redo"
- "abort", "stop that", "no", "nope", "undo", "delete", "remove all"

SET_BOX action (switching nesting box):
- "box", "bucks", "Bach", "blocks", "walks"
- "nesting box", "nest box", "next box"
- When followed by a number/letter, treat as set_box

Actions:
- "collect": Log eggs. Requires color, optional count (default 1), destination (default "sale"), nesting_box
- "set_box": Switch nesting box. Requires nesting_box
- "set_carton": Switch active carton. Requires carton field (carton name/number)
- "confirm": Save/confirm staged eggs. No additional fields needed.
- "cancel": Clear staged eggs. No additional fields needed.
- "mic_on": Start listening. No additional fields needed.
- "mic_off": Stop listening. No additional fields needed.  
- "mic_refresh": Restart the microphone connection. No additional fields needed.
- "query": Questions about data. Include query field.

Response format:
{
  "commands": [...],
  "isQuery": false
}

Example outputs:

"3 white eggs for hatching from box 1" →
{"commands": [{"action": "collect", "count": 3, "color": "White", "destination": "incubation", "nesting_box": "1"}], "isQuery": false}

"two brown for sale" →
{"commands": [{"action": "collect", "count": 2, "color": "Brown", "destination": "sale"}], "isQuery": false}

"one blue egg for home" →
{"commands": [{"action": "collect", "count": 1, "color": "Blue", "destination": "farm_consumption"}], "isQuery": false}

"3 brown for sale, 2 blue for hatching" →
{"commands": [{"action": "collect", "count": 3, "color": "Brown", "destination": "sale"}, {"action": "collect", "count": 2, "color": "Blue", "destination": "incubation"}], "isQuery": false}

"switch to box 2" / "nesting box A1" / "bucks 3" / "Bach 2" →
{"commands": [{"action": "set_box", "nesting_box": "2"}], "isQuery": false}

"done" / "John" / "Don" / "dawn" / "gun" / "save" / "safe" / "say" / "confirm" / "that's all" / "finished" / "yeah" →
{"commands": [{"action": "confirm"}], "isQuery": false}

"cancel" / "clear" / "Claire" / "can sell" / "never mind" / "start over" / "no" / "undo" →
{"commands": [{"action": "cancel"}], "isQuery": false}

"mic on" / "Mike on" / "bike on" / "start listening" / "unmute" →
{"commands": [{"action": "mic_on"}], "isQuery": false}

"mic off" / "Mike off" / "Paul" / "stop listening" / "mute" / "pause" →
{"commands": [{"action": "mic_off"}], "isQuery": false}

"refresh mic" / "refresh Mike" / "restart bike" / "reset mic" / "fix mic" →
{"commands": [{"action": "mic_refresh"}], "isQuery": false}

"how many eggs today?" →
{"commands": [{"action": "query", "query": "how many eggs today?"}], "isQuery": true}

"carton 1" / "car ten one" / "carbon 2" / "switch to carton CRT-001" →
{"commands": [{"action": "set_carton", "carton": "1"}], "isQuery": false}

Color mapping (normalize to these):
- tan, beige → Cream
- chocolate, dark → Dark Brown
- light → Light Brown  
- teal → Blue-Green
- mint → Green
- spotted → Speckled

Number words: one/a/an=1, two/to/too=2, three=3, four/for=4, five=5, six=6, seven=7, eight=8, nine=9, ten=10, eleven=11, twelve=12

Destinations:
- "sale" (default): for sale, to sell, selling
- "incubation": for hatching, to hatch, incubate, for incubation, incubator
- "farm_consumption": for home, for us, personal, keep, farm use, home use, eating

Carton Selection:
- When user says "carton X" or similar, return set_carton action with the carton name/number
- Cartons inherit their destination (sale/incubation/farm_consumption) so eggs don't need explicit destination

Be smart about natural language. Extract the intent even if phrased conversationally.
If a word sounds like a command phonetically, treat it as that command.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { transcript, availableColors, availableBoxes, availableCartons } = await req.json();
    
    if (!transcript || typeof transcript !== "string") {
      return new Response(
        JSON.stringify({ error: "transcript is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[parse-egg-command] Parsing transcript:", transcript);
    console.log("[parse-egg-command] Available colors:", availableColors);
    console.log("[parse-egg-command] Available boxes:", availableBoxes);
    console.log("[parse-egg-command] Available cartons:", availableCartons);

    // Generate phonetic aliases for nesting boxes
    const formatBoxesWithPhonetics = (boxes: string[]): string => {
      const NUMBER_MAP: Record<string, string[]> = {
        '1': ['one', 'won'], '2': ['two', 'to', 'too'], '3': ['three', 'tree'],
        '4': ['four', 'for'], '5': ['five'], '6': ['six'], '7': ['seven'],
        '8': ['eight', 'ate'], '9': ['nine'], '10': ['ten'], '11': ['eleven'], '12': ['twelve'],
      };
      
      return boxes.map(box => {
        const lower = box.toLowerCase();
        const aliases: Set<string> = new Set([box]);
        
        // Extract trailing number and add variations
        const numMatch = lower.match(/(\d+)$/);
        if (numMatch && NUMBER_MAP[numMatch[1]]) {
          NUMBER_MAP[numMatch[1]].forEach(alias => {
            aliases.add(lower.replace(/\d+$/, alias));
          });
          // Also add just the number variants
          NUMBER_MAP[numMatch[1]].forEach(a => aliases.add(a));
          aliases.add(numMatch[1]);
        }
        
        const aliasArr = [...aliases];
        return `- "${box}" (also: ${aliasArr.slice(1, 6).join(', ')})`;
      }).join('\n');
    };

    // Format carton names with phonetic hints
    const formatCartonsWithPhonetics = (cartons: string[]): string => {
      return cartons.map(c => `- "${c}"`).join('\n');
    };

    const userMessage = `Parse this voice command: "${transcript}"
${availableColors ? `\nAvailable egg colors on this farm: ${availableColors.join(", ")}` : ""}
${availableBoxes && availableBoxes.length > 0 ? `\nAvailable nesting boxes (with common mishearings):\n${formatBoxesWithPhonetics(availableBoxes)}` : ""}
${availableCartons && availableCartons.length > 0 ? `\nAvailable cartons:\n${formatCartonsWithPhonetics(availableCartons)}` : ""}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage }
        ],
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[parse-egg-command] Lovable AI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("No content in AI response");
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
