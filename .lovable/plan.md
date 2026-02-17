

# Secure Stripe Setup -- Next Steps

## Immediate Action Required

Your Stripe test key was shared in plain text in this chat. For security:

1. **Go to your Stripe Dashboard** > Developers > API Keys
2. **Roll (regenerate) your test secret key** to invalidate the exposed one
3. Copy the **new** `sk_test_...` key

## What Happens Next

Once I trigger the Enable Stripe tool:

1. A **secure input prompt** will appear in the chat -- paste your new key there
2. The key gets stored as an encrypted backend secret (never in code or chat history)
3. I'll then have access to Stripe-specific tools to create products, prices, and checkout sessions
4. I'll proceed with building all three edge functions from the approved plan:
   - `create-smart-mode-checkout` -- Stripe Checkout for $3/mo
   - `stripe-webhook` -- handles payment events
   - `create-customer-portal` -- self-service billing management

## No Code Changes in This Step

This step is purely about securely connecting your Stripe account. The implementation (edge functions, UI, hook updates) follows immediately after.

