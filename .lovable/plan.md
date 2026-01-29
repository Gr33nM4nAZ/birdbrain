
## Plan: Complete Referral & Invite Credit System

### Current State Analysis

The referral system infrastructure exists but **is not fully wired up**:

| Component | Status | Issue |
|-----------|--------|-------|
| Referral codes | Working | Farms get auto-generated codes |
| Join page `/join` | Working | Validates and stores code |
| `process_referral` RPC | Partial | Creates `referral_rewards` but **doesn't issue credits** |
| Credits table | Exists | `user_credits` table is empty |
| Referrals page | Working | Shows stats from `referral_rewards` |
| Team invitations | Working | Via `farm_invitations` table |

### Root Problem

The `process_referral` function creates records in `referral_rewards` but **never inserts into `user_credits`**. Credits are tracked per-user-per-farm, but the function only knows farm_id, not who the farm owner is.

---

### Solution

**1. Update `process_referral` function to also issue credits**

Add credit issuance after creating `referral_rewards`:

```sql
-- After inserting tier 1 reward, issue credits to referring farm owner
INSERT INTO public.user_credits (user_id, farm_id, amount, reason)
SELECT 
  f.owner_user_id,
  _referring_farm_id,
  _config.tier1_reward_amount,
  'Referral: Tier 1 reward - new farm signup'
FROM public.farms f
WHERE f.id = _referring_farm_id;

-- After inserting tier 2 reward, issue credits to tier 2 farm owner
INSERT INTO public.user_credits (user_id, farm_id, amount, reason)
SELECT 
  f.owner_user_id,
  _tier2_farm_id,
  _config.tier2_reward_amount,
  'Referral: Tier 2 reward - indirect signup'
FROM public.farms f
WHERE f.id = _tier2_farm_id;
```

**2. Add RLS policy for `user_credits` inserts (if missing)**

Ensure the function (running as definer) can insert credits.

**3. Optionally: Award credits to the referred user too**

The spec mentions both parties getting credits. We can add:
```sql
-- Award credits to the new farm owner as a signup bonus
INSERT INTO public.user_credits (user_id, farm_id, amount, reason)
SELECT 
  f.owner_user_id,
  _new_farm_id,
  10, -- Welcome bonus amount (configurable)
  'Welcome bonus: Signed up via referral'
FROM public.farms f
WHERE f.id = _new_farm_id;
```

---

### Database Changes

**Migration: Update `process_referral` function**

```sql
CREATE OR REPLACE FUNCTION public.process_referral(_new_farm_id UUID, _referral_code TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _referring_farm_id UUID;
  _tier2_farm_id UUID;
  _config RECORD;
  _referring_owner_id UUID;
  _tier2_owner_id UUID;
BEGIN
  -- Get active program config
  SELECT * INTO _config FROM public.referral_program_config WHERE is_active = TRUE LIMIT 1;
  
  IF _config IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'No active referral program');
  END IF;
  
  -- Find the referring farm and its owner
  SELECT id, owner_user_id INTO _referring_farm_id, _referring_owner_id 
  FROM public.farms WHERE referral_code = UPPER(_referral_code);
  
  IF _referring_farm_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Invalid referral code');
  END IF;
  
  -- Don't allow self-referral
  IF _referring_farm_id = _new_farm_id THEN
    RETURN json_build_object('success', false, 'error', 'Cannot refer yourself');
  END IF;
  
  -- Update new farm with referral
  UPDATE public.farms SET referred_by_farm_id = _referring_farm_id WHERE id = _new_farm_id;
  
  -- Create tier 1 reward record
  INSERT INTO public.referral_rewards (referring_farm_id, referred_farm_id, tier, reward_type, reward_amount)
  VALUES (_referring_farm_id, _new_farm_id, 1, _config.tier1_reward_type, _config.tier1_reward_amount);
  
  -- Issue tier 1 credits to referring farm owner
  IF _config.tier1_reward_type = 'CREDITS' THEN
    INSERT INTO public.user_credits (user_id, farm_id, amount, reason)
    VALUES (_referring_owner_id, _referring_farm_id, _config.tier1_reward_amount, 
            'Referral bonus: Direct signup (Tier 1)');
  END IF;
  
  -- Check for tier 2 (if enabled)
  IF _config.tier2_enabled THEN
    SELECT f.id, f.owner_user_id INTO _tier2_farm_id, _tier2_owner_id 
    FROM public.farms f 
    WHERE f.id = (SELECT referred_by_farm_id FROM public.farms WHERE id = _referring_farm_id);
    
    IF _tier2_farm_id IS NOT NULL THEN
      -- Create tier 2 reward record
      INSERT INTO public.referral_rewards (referring_farm_id, referred_farm_id, tier, original_referring_farm_id, reward_type, reward_amount)
      VALUES (_tier2_farm_id, _new_farm_id, 2, _referring_farm_id, _config.tier2_reward_type, _config.tier2_reward_amount);
      
      -- Issue tier 2 credits
      IF _config.tier2_reward_type = 'CREDITS' THEN
        INSERT INTO public.user_credits (user_id, farm_id, amount, reason)
        VALUES (_tier2_owner_id, _tier2_farm_id, _config.tier2_reward_amount, 
                'Referral bonus: Indirect signup (Tier 2)');
      END IF;
    END IF;
  END IF;
  
  RETURN json_build_object('success', true, 'referring_farm_id', _referring_farm_id);
END;
$$;
```

**Add RLS policy for user_credits INSERT**

```sql
-- Allow the process_referral function (security definer) to insert credits
-- Since it's SECURITY DEFINER, it runs as owner and bypasses RLS
-- But we should also allow users to view their own credits

CREATE POLICY "Users can view their own credits"
ON public.user_credits FOR SELECT
USING (user_id = auth.uid());
```

---

### Summary of Changes

| File/Location | Change |
|---------------|--------|
| **Database Migration** | Replace `process_referral` function to issue credits |
| **Database Migration** | Add SELECT RLS policy for `user_credits` if missing |

### Testing Plan

1. Create a test farm with referral code
2. Use the referral link to sign up a new user
3. Create a new farm for the new user
4. Verify:
   - `referral_rewards` has a Tier 1 record
   - `user_credits` has a credit entry for the referring farm owner
   - The `/referrals` page shows the new referral
   - The `/credits-history` page shows the credit

### What This Enables

- Referring farm owners actually receive credits in their balance
- Tier 2 owners also receive credits when their referrals refer others
- The Credits History page will show actual transactions
- The existing Referrals page will continue to work (already reads from `referral_rewards`)
