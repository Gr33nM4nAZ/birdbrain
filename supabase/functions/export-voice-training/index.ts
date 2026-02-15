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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify the caller is a super admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check super admin
    const { data: adminCheck } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .single();

    // Use RPC or direct check - for now verify via super_admins if it exists
    const { data: superAdmin } = await supabase
      .from("super_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .single();

    if (!superAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse query params
    const url = new URL(req.url);
    const farmId = url.searchParams.get("farm_id");
    const limit = parseInt(url.searchParams.get("limit") || "1000");
    const confirmedOnly = url.searchParams.get("confirmed_only") !== "false";

    // Build query
    let query = supabase
      .from("voice_training_logs")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(limit);

    if (farmId) {
      query = query.eq("farm_id", farmId);
    }

    if (confirmedOnly) {
      query = query.not("final_commands", "is", null)
        .neq("correction_type", "cancelled");
    }

    const { data: logs, error } = await query;

    if (error) {
      throw error;
    }

    // Convert to JSONL format for ML training
    const jsonlLines = (logs || []).map((log: any) => {
      return JSON.stringify({
        input: {
          transcript: log.raw_transcript,
          available_colors: log.available_colors,
          available_boxes: log.available_boxes,
          available_cartons: log.available_cartons,
        },
        output: log.final_commands || log.parsed_commands,
        metadata: {
          parse_mode: log.parse_mode,
          was_corrected: log.was_corrected,
          correction_type: log.correction_type,
          confidence_score: log.confidence_score,
          session_id: log.session_id,
          farm_id: log.farm_id,
          created_at: log.created_at,
        },
      });
    });

    const jsonlContent = jsonlLines.join("\n");

    return new Response(jsonlContent, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/jsonl",
        "Content-Disposition": `attachment; filename="voice-training-data-${new Date().toISOString().slice(0, 10)}.jsonl"`,
      },
    });
  } catch (error) {
    console.error("[export-voice-training] Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
