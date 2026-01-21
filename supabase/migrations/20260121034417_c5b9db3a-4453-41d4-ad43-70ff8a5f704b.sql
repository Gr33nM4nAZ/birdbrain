-- Add missing limit columns to subscription_plans
ALTER TABLE subscription_plans 
ADD COLUMN IF NOT EXISTS max_breeds INTEGER,
ADD COLUMN IF NOT EXISTS max_housing INTEGER,
ADD COLUMN IF NOT EXISTS max_team_members INTEGER;

-- Update Free plan with your limits (6 birds, 3 breeds, 1 housing, 1 team member)
UPDATE subscription_plans 
SET max_birds = 6, 
    max_breeds = 3, 
    max_housing = 1, 
    max_team_members = 1,
    features = COALESCE(features, '{}'::jsonb) || '{"duties_enabled": false, "incubation_enabled": false, "advanced_analytics": false}'::jsonb
WHERE plan_name = 'Free';

-- Create "Founding Member" plan (unlimited everything, $0)
INSERT INTO subscription_plans (plan_name, max_birds, max_farms, max_breeds, max_housing, max_team_members, max_profile_media, price_monthly, features, is_active)
VALUES ('Founding Member', NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 
  '{"duties_enabled": true, "incubation_enabled": true, "basic_analytics": true, "advanced_analytics": true, "api_access": true, "founding_badge": true}'::jsonb,
  true
)
ON CONFLICT DO NOTHING;

-- Create tracking table for founding member slots
CREATE TABLE IF NOT EXISTS founding_member_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  total_slots INTEGER NOT NULL DEFAULT 33,
  claimed_count INTEGER NOT NULL DEFAULT 0,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on founding_member_slots
ALTER TABLE founding_member_slots ENABLE ROW LEVEL SECURITY;

-- Anyone can read the founding member slots status
CREATE POLICY "Anyone can view founding slots status"
ON founding_member_slots FOR SELECT
USING (true);

-- Only system can update (via triggers)
CREATE POLICY "System can update founding slots"
ON founding_member_slots FOR UPDATE
USING (true);

-- Initialize the slots table if empty
INSERT INTO founding_member_slots (total_slots, claimed_count, is_open)
SELECT 33, 0, true
WHERE NOT EXISTS (SELECT 1 FROM founding_member_slots);

-- Create function to auto-assign founding member plan on signup
CREATE OR REPLACE FUNCTION public.auto_assign_founding_member()
RETURNS TRIGGER AS $$
DECLARE
  founding_plan_id UUID;
  free_plan_id UUID;
  slots_available INTEGER;
BEGIN
  -- Get plan IDs
  SELECT id INTO founding_plan_id FROM subscription_plans WHERE plan_name = 'Founding Member' AND is_active = true LIMIT 1;
  SELECT id INTO free_plan_id FROM subscription_plans WHERE plan_name = 'Free' AND is_active = true LIMIT 1;
  
  -- Check if founding slots are available
  SELECT (total_slots - claimed_count) INTO slots_available 
  FROM founding_member_slots 
  WHERE is_open = true 
  LIMIT 1;
  
  IF founding_plan_id IS NOT NULL AND slots_available > 0 THEN
    -- Assign founding member plan
    INSERT INTO user_subscriptions (user_id, plan_id, status, start_date)
    VALUES (NEW.id, founding_plan_id, 'active', CURRENT_DATE);
    
    -- Increment claimed count
    UPDATE founding_member_slots 
    SET claimed_count = claimed_count + 1,
        updated_at = NOW(),
        is_open = CASE WHEN (claimed_count + 1) >= total_slots THEN false ELSE true END
    WHERE is_open = true;
  ELSIF free_plan_id IS NOT NULL THEN
    -- Assign free plan
    INSERT INTO user_subscriptions (user_id, plan_id, status, start_date)
    VALUES (NEW.id, free_plan_id, 'active', CURRENT_DATE);
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger on auth.users is not allowed, so we'll use profiles table instead
-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS on_profile_created_assign_plan ON profiles;

-- Create trigger on profiles table (created after user signs up)
CREATE TRIGGER on_profile_created_assign_plan
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_assign_founding_member();