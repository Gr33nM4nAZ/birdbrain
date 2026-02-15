

# Stripe Paywall for AI Voice Assistance + Credits Stay Hidden

## Overview

Set up Stripe integration for payments, add "AI Voice Assistant" as a $20/mo subscription product, and gate the HD Voice (ElevenLabs) + Smart Mode (AI parsing) behind a Stripe-powered paywall. Credits remain hidden throughout -- no changes needed there since they're already commented out.

## Step 1: Enable Stripe

- Use the Stripe integration tool to collect your Stripe secret key
- This unlocks Stripe product/price creation and checkout session tools

## Step 2: Create Stripe Product

- Create a "AI Voice Assistant" product in Stripe at **$20/mo** recurring
- This covers HD Voice (ElevenLabs TTS) and Smart Mode (AI parsing via Lovable AI)

## Step 3: Add Database Support

Add a new table to track voice subscriptions and link them to Stripe:

```text
voice_subscriptions
  - id (UUID, PK)
  - user_id (UUID, references profiles)
  - farm_id (UUID, references farms)
  - stripe_subscription_id (TEXT, unique)
  - stripe_customer_id (TEXT)
  - status (TEXT: 'active', 'canceled', 'past_due', 'trialing')
  - current_period_end (TIMESTAMPTZ)
  - created_at / updated_at
```

Also add an `upgrade_pricing` row for `ai_voice` at $20/mo and a `feature_modules` row for `ai_voice`.

RLS policies: users can only read their own farm's voice subscription records.

## Step 4: Create Stripe Checkout Edge Function

- Build `create-voice-checkout` edge function
- Creates a Stripe Checkout Session for the $20/mo AI Voice plan
- Uses Stripe Customer portal for managing/canceling
- Returns checkout URL to redirect user

## Step 5: Create Stripe Webhook Edge Function

- Build `stripe-webhook` edge function
- Listens for `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`
- Updates `voice_subscriptions` table status accordingly

## Step 6: Create `useVoiceSubscription` Hook

- Queries `voice_subscriptions` for the current user/farm
- Exposes `hasVoiceAccess` boolean (true if active subscription OR Founding/Alpha Founding member)
- Exposes `startCheckout()` to redirect to Stripe
- Exposes `manageSubscription()` for the Stripe Customer Portal

## Step 7: Update UI Gating

### EggCollectionMode.tsx
- Replace the current `!isFreeTier` check on the HD Voice toggle with `hasVoiceAccess`
- When a non-subscriber taps the HD button, show the upgrade dialog with a "$20/mo" CTA that calls `startCheckout()`
- Also gate Smart Mode (AI parsing) behind `hasVoiceAccess` -- free users only get Quick Mode + Standard Voice

### HatchCheckMode.tsx
- Same gating pattern: HD Voice toggle requires `hasVoiceAccess`

### QuickCompleteCard.tsx
- Same pattern for consistency

## Step 8: Credits Remain Hidden

No changes needed -- credits are already commented out in:
- `UpgradeWithCreditsDialog.tsx` (credit balance + unlock UI commented out)
- `App.tsx` (credits route commented out)
- Backend credit tracking continues silently for future use

## What's Gated Behind $20/mo

| Feature | Free Users | $20/mo Subscribers |
|---------|-----------|-------------------|
| Standard Voice (browser TTS) | Yes | Yes |
| HD Voice (ElevenLabs) | No | Yes |
| Quick Mode (regex parsing) | Yes | Yes |
| Smart Mode (AI parsing) | No | Yes |
| Voice input (microphone) | Yes | Yes |

## Files to Create
| File | Purpose |
|------|---------|
| `supabase/functions/create-voice-checkout/index.ts` | Stripe checkout session creation |
| `supabase/functions/stripe-webhook/index.ts` | Stripe webhook handler |
| `src/hooks/useVoiceSubscription.tsx` | Voice subscription state + checkout trigger |

## Files to Modify
| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Gate HD Voice + Smart Mode behind `hasVoiceAccess` |
| `src/components/duties/HatchCheckMode.tsx` | Gate HD Voice behind `hasVoiceAccess` |
| `src/components/qr/QuickCompleteCard.tsx` | Gate HD Voice behind `hasVoiceAccess` |

## Database Migration
- Create `voice_subscriptions` table with RLS
- Insert `ai_voice` row into `upgrade_pricing` ($20/mo, $200/yr)
- Insert `ai_voice` row into `feature_modules`

