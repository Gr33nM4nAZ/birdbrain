

# Wire Up Stripe for $3/mo Smart Mode Subscription

## Overview

Connect Stripe to the project and create a checkout + webhook flow so Free tier users can subscribe to a **$3/mo "Smart Mode Unlimited"** plan that removes the 10-command monthly cap on AI voice parsing.

## What Exists Today

- `subscription_plans` table with Free, Founding Member, Hobby, Professional, Enterprise plans
- `user_subscriptions` table with a `stripe_subscription_id` column (unused)
- `smart_mode_usage` table tracking monthly command counts
- `useSmartModeAccess` hook that checks Founding/Alpha for unlimited, Free for 10/mo limit
- **No Stripe product, no checkout, no webhook, no Stripe secret key configured**

## What We'll Build

### 1. Enable Stripe Integration

Use the Lovable Stripe tool to connect the user's Stripe account and collect their secret key. This unlocks Stripe-specific tools for creating products and prices.

### 2. Create Stripe Product + Price

- Product: "Smart Mode Unlimited"
- Price: $3.00/month recurring
- Store the Stripe price ID in a new `subscription_plans` row or as a config value

### 3. New Database Plan Row

Add a `Smart Mode Unlimited` plan to `subscription_plans`:
- `plan_name`: "Smart Mode Unlimited"
- `price_monthly`: 3.00
- `max_scheduled_duties_per_week`: null (unlimited)
- `features`: `{ "smart_mode_unlimited": true, "duties_enabled": true, ... }`

### 4. Checkout Edge Function (`create-smart-mode-checkout`)

- Accepts authenticated user request
- Creates a Stripe Checkout Session (mode: subscription) for the $3/mo price
- Passes `user_id` in metadata for webhook reconciliation
- Returns the checkout URL to redirect the user

### 5. Webhook Edge Function (`stripe-webhook`)

- Receives Stripe events (`checkout.session.completed`, `customer.subscription.deleted`, `invoice.payment_failed`)
- On successful checkout: create/update `user_subscriptions` row with `stripe_subscription_id`, link to the Smart Mode plan, set status to `active`
- On cancellation/failure: set subscription status to `cancelled`

### 6. Customer Portal Edge Function (`create-customer-portal`)

- Creates a Stripe Customer Portal session so users can manage/cancel their subscription without us building billing UI

### 7. Update `useSmartModeAccess` Hook

- Check if user has an active `Smart Mode Unlimited` subscription (in addition to Founding/Alpha)
- If yes, treat as unlimited -- skip the 10/mo cap

### 8. Upgrade UI in Egg Collection Mode

- When free user hits their limit (or is near it), show a CTA: "Upgrade to unlimited for $3/mo"
- Button triggers the checkout edge function and redirects to Stripe
- After successful payment and redirect back, refetch subscription state

### 9. Account Settings Subscription Management

- Show current plan status on the Account Settings page
- "Manage Subscription" button that opens Stripe Customer Portal
- Show "Smart Mode Unlimited - Active" badge if subscribed

## Flow Diagram

```text
Free User hits limit
  --> "Upgrade for $3/mo" button
  --> calls create-smart-mode-checkout edge function
  --> redirects to Stripe Checkout
  --> pays $3
  --> Stripe fires webhook to stripe-webhook edge function
  --> webhook creates user_subscriptions row (plan = Smart Mode Unlimited)
  --> user redirected back to app
  --> useSmartModeAccess sees active sub --> unlimited commands
```

## Technical Details

### Files to Create

| File | Purpose |
|------|---------|
| `supabase/functions/create-smart-mode-checkout/index.ts` | Creates Stripe Checkout session |
| `supabase/functions/stripe-webhook/index.ts` | Handles Stripe webhook events |
| `supabase/functions/create-customer-portal/index.ts` | Creates Stripe billing portal session |

### Files to Modify

| File | Change |
|------|--------|
| `src/hooks/useSmartModeAccess.tsx` | Check for active Smart Mode Unlimited subscription |
| `src/components/duties/EggCollectionMode.tsx` | Add upgrade CTA when near/at limit |
| `src/pages/AccountSettings.tsx` | Add subscription status + manage button |

### Database Changes

- Insert new row in `subscription_plans` for "Smart Mode Unlimited" at $3/mo
- Potentially add `stripe_customer_id` column to `profiles` table for Stripe customer tracking

### Prerequisites

- User must provide their Stripe secret key via the Stripe integration tool
- Stripe webhook endpoint URL must be configured in the Stripe dashboard

