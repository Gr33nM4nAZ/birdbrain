-- Add tier tracking to referral_rewards
ALTER TABLE public.referral_rewards
ADD COLUMN IF NOT EXISTS tier INTEGER NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS original_referring_farm_id UUID REFERENCES public.farms(id) ON DELETE SET NULL;

-- Create super_admins table
CREATE TABLE public.super_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  granted_by UUID REFERENCES auth.users(id),
  is_active BOOLEAN DEFAULT TRUE,
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.super_admins ENABLE ROW LEVEL SECURITY;

-- Security definer function to check super admin status
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.super_admins
    WHERE user_id = _user_id AND is_active = TRUE
  )
$$;

-- RLS policy for super_admins table
CREATE POLICY "Super admins can view super_admins"
ON public.super_admins FOR SELECT
TO authenticated
USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can manage super_admins"
ON public.super_admins FOR ALL
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- Admin-configurable referral program settings
CREATE TABLE public.referral_program_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_name TEXT NOT NULL DEFAULT 'Standard Referral',
  tier1_reward_type TEXT NOT NULL DEFAULT 'CREDITS',
  tier1_reward_amount INTEGER NOT NULL DEFAULT 100,
  tier2_enabled BOOLEAN DEFAULT TRUE,
  tier2_reward_type TEXT DEFAULT 'CREDITS',
  tier2_reward_amount INTEGER DEFAULT 25,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS for referral_program_config
ALTER TABLE public.referral_program_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active config"
ON public.referral_program_config FOR SELECT
TO authenticated
USING (is_active = TRUE);

CREATE POLICY "Super admins can manage config"
ON public.referral_program_config FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can update config"
ON public.referral_program_config FOR UPDATE
TO authenticated
USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can delete config"
ON public.referral_program_config FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- Insert default config
INSERT INTO public.referral_program_config (program_name, tier2_enabled) 
VALUES ('Standard Referral', TRUE);

-- Function to process referrals with tier tracking
CREATE OR REPLACE FUNCTION public.process_referral(
  _new_farm_id UUID,
  _referral_code TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _referring_farm_id UUID;
  _tier2_farm_id UUID;
  _config RECORD;
  _result JSON;
BEGIN
  -- Get active program config
  SELECT * INTO _config FROM public.referral_program_config WHERE is_active = TRUE LIMIT 1;
  
  IF _config IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'No active referral program');
  END IF;
  
  -- Find the referring farm
  SELECT id INTO _referring_farm_id FROM public.farms WHERE referral_code = UPPER(_referral_code);
  
  IF _referring_farm_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Invalid referral code');
  END IF;
  
  -- Don't allow self-referral
  IF _referring_farm_id = _new_farm_id THEN
    RETURN json_build_object('success', false, 'error', 'Cannot refer yourself');
  END IF;
  
  -- Update new farm with referral
  UPDATE public.farms SET referred_by_farm_id = _referring_farm_id WHERE id = _new_farm_id;
  
  -- Create tier 1 reward
  INSERT INTO public.referral_rewards (referring_farm_id, referred_farm_id, tier, reward_type, reward_amount)
  VALUES (_referring_farm_id, _new_farm_id, 1, _config.tier1_reward_type, _config.tier1_reward_amount);
  
  -- Check for tier 2 (if enabled)
  IF _config.tier2_enabled THEN
    SELECT referred_by_farm_id INTO _tier2_farm_id FROM public.farms WHERE id = _referring_farm_id;
    
    IF _tier2_farm_id IS NOT NULL THEN
      INSERT INTO public.referral_rewards (referring_farm_id, referred_farm_id, tier, original_referring_farm_id, reward_type, reward_amount)
      VALUES (_tier2_farm_id, _new_farm_id, 2, _referring_farm_id, _config.tier2_reward_type, _config.tier2_reward_amount);
    END IF;
  END IF;
  
  RETURN json_build_object('success', true, 'referring_farm_id', _referring_farm_id);
END;
$$;

-- Function to get referral stats for a farm
CREATE OR REPLACE FUNCTION public.get_farm_referral_stats(_farm_id UUID)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT json_build_object(
    'tier1_count', (SELECT COUNT(*) FROM public.referral_rewards WHERE referring_farm_id = _farm_id AND tier = 1),
    'tier2_count', (SELECT COUNT(*) FROM public.referral_rewards WHERE referring_farm_id = _farm_id AND tier = 2),
    'total_credits', (SELECT COALESCE(SUM(reward_amount), 0) FROM public.referral_rewards WHERE referring_farm_id = _farm_id AND reward_type = 'CREDITS'),
    'recent_referrals', (
      SELECT json_agg(r ORDER BY r.created_at DESC)
      FROM (
        SELECT rr.tier, rr.reward_amount, rr.created_at, f.farm_name as referred_farm_name
        FROM public.referral_rewards rr
        JOIN public.farms f ON f.id = rr.referred_farm_id
        WHERE rr.referring_farm_id = _farm_id
        ORDER BY rr.created_at DESC
        LIMIT 10
      ) r
    )
  )
$$;

-- Trigger to update referral_program_config updated_at
CREATE TRIGGER update_referral_program_config_updated_at
BEFORE UPDATE ON public.referral_program_config
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();