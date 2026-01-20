import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ValidationRequest {
  email: string;
  turnstileToken: string;
}

interface TurnstileResponse {
  success: boolean;
  'error-codes'?: string[];
}

interface EmailCheckResponse {
  disposable: boolean;
  malicious?: boolean;
  risk?: number;
  error?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, turnstileToken }: ValidationRequest = await req.json();

    // Validate required fields
    if (!email || !turnstileToken) {
      return new Response(
        JSON.stringify({ valid: false, reason: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Step 1: Verify Turnstile token
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
    if (!turnstileSecret) {
      console.error('TURNSTILE_SECRET_KEY not configured');
      return new Response(
        JSON.stringify({ valid: false, reason: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const turnstileFormData = new FormData();
    turnstileFormData.append('secret', turnstileSecret);
    turnstileFormData.append('response', turnstileToken);

    const turnstileResponse = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: turnstileFormData,
      }
    );

    const turnstileResult: TurnstileResponse = await turnstileResponse.json();

    if (!turnstileResult.success) {
      console.log('Turnstile verification failed:', turnstileResult['error-codes']);
      return new Response(
        JSON.stringify({ valid: false, reason: 'Security verification failed. Please try again.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Step 2: Validate email using RapidAPI Mailcheck
    const rapidApiKey = Deno.env.get('CHECK_EMAIL_API_KEY');
    
    if (rapidApiKey) {
      try {
        // Extract domain from email
        const emailDomain = email.split('@')[1];
        
        const emailCheckResponse = await fetch(
          `https://mailcheck.p.rapidapi.com/?domain=${encodeURIComponent(emailDomain)}`,
          {
            method: 'GET',
            headers: {
              'x-rapidapi-host': 'mailcheck.p.rapidapi.com',
              'x-rapidapi-key': rapidApiKey,
            },
          }
        );

        if (emailCheckResponse.ok) {
          const emailResult = await emailCheckResponse.json();
          console.log('Email check result:', JSON.stringify(emailResult));

          // Block disposable emails
          if (emailResult.disposable === true) {
            return new Response(
              JSON.stringify({ valid: false, reason: 'Disposable email addresses are not allowed. Please use a permanent email.' }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Block emails marked for blocking
          if (emailResult.block === true) {
            return new Response(
              JSON.stringify({ valid: false, reason: 'This email address has been flagged. Please use a different email.' }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Block if domain is not valid
          if (emailResult.valid === false) {
            return new Response(
              JSON.stringify({ valid: false, reason: 'This email domain appears to be invalid. Please use a valid email address.' }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Block high-risk emails (risk score > 50)
          if (emailResult.risk && emailResult.risk > 50) {
            return new Response(
              JSON.stringify({ valid: false, reason: 'This email address appears to be high-risk. Please use a different email.' }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        } else {
          console.error('Email check API error:', emailCheckResponse.status);
        }
      } catch (emailError) {
        console.error('Email validation error:', emailError);
      }
    } else {
      console.log('CHECK_EMAIL_API_KEY not configured, skipping email validation');
    }

    // All checks passed
    return new Response(
      JSON.stringify({ valid: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Validation error:', error);
    return new Response(
      JSON.stringify({ valid: false, reason: 'An unexpected error occurred. Please try again.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
