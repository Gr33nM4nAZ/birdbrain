-- =============================================
-- Fix farms visibility RLS bug
-- New users were seeing farms with public content because 
-- the policy applied to ALL users, not just anonymous ones
-- =============================================

-- Drop the problematic policy that lets auth users see other farms
DROP POLICY IF EXISTS "Anyone can view farms for publicly shared content" ON public.farms;

-- Recreate for anonymous users ONLY (for public bird/flock profile viewing)
CREATE POLICY "Anonymous users can view farms with public content"
ON public.farms FOR SELECT
TO anon
USING (
  (EXISTS (SELECT 1 FROM farm_birds WHERE farm_birds.farm_id = farms.id AND farm_birds.is_publicly_shareable = true))
  OR (EXISTS (SELECT 1 FROM flocks WHERE flocks.farm_id = farms.id AND flocks.is_publicly_shareable = true))
);

-- =============================================
-- Add referral system columns to farms table
-- =============================================

ALTER TABLE public.farms
ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS referred_by_farm_id UUID REFERENCES public.farms(id) ON DELETE SET NULL;

-- Generate referral codes for existing farms
UPDATE public.farms 
SET referral_code = UPPER(SUBSTRING(MD5(id::text || created_at::text) FROM 1 FOR 8))
WHERE referral_code IS NULL;

-- Create trigger to auto-generate referral codes for new farms
CREATE OR REPLACE FUNCTION public.generate_farm_referral_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := UPPER(SUBSTRING(MD5(NEW.id::text || NOW()::text) FROM 1 FOR 8));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS set_farm_referral_code ON public.farms;
CREATE TRIGGER set_farm_referral_code
BEFORE INSERT ON public.farms
FOR EACH ROW EXECUTE FUNCTION public.generate_farm_referral_code();

-- =============================================
-- Create referral_rewards table
-- =============================================

CREATE TABLE IF NOT EXISTS public.referral_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referring_farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  referred_farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL,
  reward_amount INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(referring_farm_id, referred_farm_id)
);

ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Farm owners can view their referral rewards"
ON public.referral_rewards FOR SELECT
USING (public.user_owns_farm(referring_farm_id) OR public.user_owns_farm(referred_farm_id));

-- =============================================
-- Create user_credits table
-- =============================================

CREATE TABLE IF NOT EXISTS public.user_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  farm_id UUID REFERENCES public.farms(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own credits"
ON public.user_credits FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "System can insert credits"
ON public.user_credits FOR INSERT
WITH CHECK (user_id = auth.uid());

-- =============================================
-- Function to get farm by referral code (for signup flow)
-- =============================================

CREATE OR REPLACE FUNCTION public.get_farm_by_referral_code(_code TEXT)
RETURNS TABLE(id UUID, farm_name TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, farm_name::TEXT FROM public.farms WHERE referral_code = UPPER(_code) LIMIT 1;
$$;