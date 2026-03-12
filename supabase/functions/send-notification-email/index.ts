import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationEmailRequest {
  type: 'duty_assigned' | 'duty_reminder' | 'duty_overdue';
  userId: string;
  data: {
    dutyName?: string;
    dutyId?: string;
    scheduledDate?: string;
    assignedBy?: string;
    farmName?: string;
  };
}

// HTML-escape user-supplied strings to prevent injection
const escapeHtml = (str: string): string =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const getSubject = (type: string, data: any): string => {
  switch (type) {
    case 'duty_assigned':
      return `[BirdBrain] New duty assigned: ${escapeHtml(data.dutyName || 'Farm Duty')}`;
    case 'duty_reminder':
      return `[BirdBrain] Reminder: ${escapeHtml(data.dutyName || 'Farm Duty')} is due today`;
    case 'duty_overdue':
      return `[BirdBrain] Overdue: ${escapeHtml(data.dutyName || 'Farm Duty')} needs attention`;
    default:
      return '[BirdBrain] Farm Notification';
  }
};

const getEmailHtml = (type: string, data: any, userName: string | null): string => {
  const greeting = userName ? `Hi ${escapeHtml(userName)}` : 'Hi there';
  const baseUrl = 'https://birdbrain.site';
  // Validate dutyId is a UUID to prevent URL manipulation
  const dutyIdSafe = data.dutyId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.dutyId)
    ? data.dutyId : null;
  const dutyLink = dutyIdSafe ? `${baseUrl}/duties/${dutyIdSafe}` : `${baseUrl}/duties`;

  const safeDutyName = escapeHtml(data.dutyName || 'Farm Duty');
  const safeScheduledDate = data.scheduledDate ? escapeHtml(data.scheduledDate) : null;
  const safeFarmName = data.farmName ? escapeHtml(data.farmName) : null;
  const safeAssignedBy = data.assignedBy ? escapeHtml(data.assignedBy) : null;

  switch (type) {
    case 'duty_assigned':
      return `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: system-ui, -apple-system, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4a7c59;">🐔 New Duty Assigned</h2>
          <p>${greeting},</p>
          <p>A new duty has been assigned to you${safeAssignedBy ? ` by ${safeAssignedBy}` : ''}:</p>
          <div style="background: #f4f4f4; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <strong style="color: #333;">${safeDutyName}</strong>
            ${safeScheduledDate ? `<br><span style="color: #666;">Scheduled for: ${safeScheduledDate}</span>` : ''}
            ${safeFarmName ? `<br><span style="color: #666;">Farm: ${safeFarmName}</span>` : ''}
          </div>
          <a href="${dutyLink}" style="display: inline-block; background: #4a7c59; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 16px;">View Duty</a>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">— The BirdBrain Team</p>
        </body>
        </html>
      `;
    case 'duty_reminder':
      return `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: system-ui, -apple-system, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #d4a574;">⏰ Duty Reminder</h2>
          <p>${greeting},</p>
          <p>Just a friendly reminder that you have a duty scheduled for today:</p>
          <div style="background: #f4f4f4; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <strong style="color: #333;">${safeDutyName}</strong>
            ${safeFarmName ? `<br><span style="color: #666;">Farm: ${safeFarmName}</span>` : ''}
          </div>
          <a href="${dutyLink}" style="display: inline-block; background: #4a7c59; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 16px;">Start Duty</a>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">— The BirdBrain Team</p>
        </body>
        </html>
      `;
    case 'duty_overdue':
      return `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: system-ui, -apple-system, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #dc3545;">⚠️ Overdue Duty</h2>
          <p>${greeting},</p>
          <p>A duty is overdue and needs your attention:</p>
          <div style="background: #fff3cd; padding: 16px; border-radius: 8px; margin: 16px 0; border-left: 4px solid #dc3545;">
            <strong style="color: #333;">${safeDutyName}</strong>
            ${safeScheduledDate ? `<br><span style="color: #666;">Was due: ${safeScheduledDate}</span>` : ''}
            ${safeFarmName ? `<br><span style="color: #666;">Farm: ${safeFarmName}</span>` : ''}
          </div>
          <a href="${dutyLink}" style="display: inline-block; background: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 16px;">Complete Now</a>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">— The BirdBrain Team</p>
        </body>
        </html>
      `;
    default:
      return `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: system-ui, -apple-system, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4a7c59;">🐔 BirdBrain Notification</h2>
          <p>${greeting},</p>
          <p>You have a new notification from BirdBrain.</p>
          <a href="${baseUrl}/notifications" style="display: inline-block; background: #4a7c59; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 16px;">View Notifications</a>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">— The BirdBrain Team</p>
        </body>
        </html>
      `;
  }
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Authentication ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const isServiceRole = token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!isServiceRole) {
      // --- User JWT validation (client-side calls) ---
      const authSupabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } }
      );

      const { data: claimsData, error: claimsError } = await authSupabase.auth.getClaims(token);
      if (claimsError || !claimsData?.claims?.sub) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      const callerUserId = claimsData.claims.sub;

      // We need to parse the body to get userId for the farm membership check,
      // but we also need it later — clone the request first
      const body = await req.clone().json();
      const targetUserId = body.userId;

      if (!targetUserId) {
        return new Response(
          JSON.stringify({ error: "Missing required field: userId" }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      // --- Farm membership check: caller must share a farm with the recipient ---
      const svcSupabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );

      const { data: sharedFarm, error: farmCheckError } = await svcSupabase
        .from("farm_users")
        .select("farm_id")
        .eq("user_id", callerUserId)
        .eq("is_active", true);

      if (farmCheckError || !sharedFarm?.length) {
        return new Response(
          JSON.stringify({ error: "Unauthorized: no farm membership" }),
          { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      const callerFarmIds = sharedFarm.map((f: any) => f.farm_id);

      const { data: recipientFarms } = await svcSupabase
        .from("farm_users")
        .select("farm_id")
        .eq("user_id", targetUserId)
        .eq("is_active", true)
        .in("farm_id", callerFarmIds);

      if (!recipientFarms?.length) {
        return new Response(
          JSON.stringify({ error: "Unauthorized: you do not share a farm with this user" }),
          { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }
    // Service-role calls (cron functions) skip JWT and farm-membership checks

    const { type, userId, data }: NotificationEmailRequest = await req.json();

    // --- Input validation ---
    if (!type || !userId) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: type, userId" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const allowedTypes = ['duty_assigned', 'duty_reminder', 'duty_overdue'];
    if (!allowedTypes.includes(type)) {
      return new Response(
        JSON.stringify({ error: "Invalid notification type" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Validate string lengths to prevent abuse
    if (data?.dutyName && data.dutyName.length > 200) {
      return new Response(
        JSON.stringify({ error: "dutyName too long" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    if (data?.farmName && data.farmName.length > 200) {
      return new Response(
        JSON.stringify({ error: "farmName too long" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Create service-role client for privileged operations
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", userId)
      .single();

    if (profileError || !profile?.email) {
      console.error("Error fetching profile:", profileError);
      return new Response(
        JSON.stringify({ error: "User profile not found", skipped: true }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Check notification preferences
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (type === "duty_reminder" && prefs?.email_duty_reminders === false) {
      return new Response(
        JSON.stringify({ skipped: true, reason: "User disabled duty reminder emails" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (type === "duty_assigned" && prefs?.email_duty_assigned === false) {
      return new Response(
        JSON.stringify({ skipped: true, reason: "User disabled duty assignment emails" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Send email (all data fields are HTML-escaped in getEmailHtml)
    const emailResponse = await resend.emails.send({
      from: "BirdBrain <notifications@birdbrain.site>",
      to: [profile.email],
      subject: getSubject(type, data),
      html: getEmailHtml(type, data, profile.full_name),
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, emailId: emailResponse.data?.id }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in send-notification-email function:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
