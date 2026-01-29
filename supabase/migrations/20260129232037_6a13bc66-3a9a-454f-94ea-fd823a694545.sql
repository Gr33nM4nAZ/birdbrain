-- Update process_referral function to issue credits to user_credits table
CREATE OR REPLACE FUNCTION public.process_referral(_new_farm_id UUID, _referral_code TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- Add RLS policy for user_credits SELECT (users can view their own credits)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'user_credits' 
    AND policyname = 'Users can view their own credits'
  ) THEN
    CREATE POLICY "Users can view their own credits"
    ON public.user_credits FOR SELECT
    USING (user_id = auth.uid());
  END IF;
END $$;

-- Also add INSERT policy for the spendCredits function in useUserCredits hook
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'user_credits' 
    AND policyname = 'Users can spend their own credits'
  ) THEN
    CREATE POLICY "Users can spend their own credits"
    ON public.user_credits FOR INSERT
    WITH CHECK (user_id = auth.uid());
  END IF;
END $$;