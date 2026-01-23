-- Insert feature modules for all upgrade_pricing feature keys that don't exist yet
INSERT INTO public.feature_modules (module_key, module_name, description, credit_cost, is_premium, icon_name, sort_order) VALUES
('birds', 'More Birds', 'Expand your bird capacity beyond the free tier limit', 50, TRUE, 'Bird', 10),
('breeds', 'More Breeds', 'Track additional breed varieties on your farm', 50, TRUE, 'Dna', 11),
('housing', 'More Housing', 'Add more coops, pens, and enclosures', 50, TRUE, 'Home', 12),
('flocks', 'More Flocks', 'Create additional flock groupings', 100, TRUE, 'Users', 13),
('team_members', 'More Team Members', 'Invite additional team members to collaborate', 25, TRUE, 'UserPlus', 14),
('duties', 'Duties & Gamification', 'Unlock task management with streaks and points', 150, TRUE, 'CheckSquare', 15),
('incubation', 'Incubation & Hatching', 'Track incubation batches and hatch rates', 150, TRUE, 'Thermometer', 16),
('brooders', 'Brooders & Nursery', 'Manage brooder units and chick development', 100, TRUE, 'Baby', 17),
('nesting_boxes', 'More Nesting Boxes', 'Expand nesting box tracking capacity', 75, TRUE, 'Box', 18),
('cartons', 'More Cartons', 'Track additional egg cartons and inventory', 50, TRUE, 'Package', 19),
('sales', 'Sales Tracking', 'Unlock sales and revenue tracking features', 100, TRUE, 'DollarSign', 20),
('expenses', 'Expense Tracking', 'Track farm expenses and manage budgets', 100, TRUE, 'Receipt', 21)
ON CONFLICT (module_key) DO NOTHING;

-- Add module_key column to upgrade_pricing for easy linking
ALTER TABLE public.upgrade_pricing 
ADD COLUMN IF NOT EXISTS module_key VARCHAR REFERENCES feature_modules(module_key);

-- Update upgrade_pricing to link to their corresponding feature_modules
UPDATE public.upgrade_pricing SET module_key = feature_key;

-- Create a function to unlock a feature by spending credits
CREATE OR REPLACE FUNCTION public.unlock_feature_with_credits(
  p_farm_id UUID,
  p_feature_key VARCHAR,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_module_id UUID;
  v_credit_cost INTEGER;
  v_current_balance INTEGER;
BEGIN
  -- Get the module_id for this feature
  SELECT id INTO v_module_id
  FROM feature_modules
  WHERE module_key = p_feature_key;
  
  IF v_module_id IS NULL THEN
    RAISE EXCEPTION 'Feature module not found for key: %', p_feature_key;
  END IF;
  
  -- Get the credit cost
  SELECT credit_cost INTO v_credit_cost
  FROM upgrade_pricing
  WHERE feature_key = p_feature_key;
  
  IF v_credit_cost IS NULL OR v_credit_cost = 0 THEN
    RAISE EXCEPTION 'No credit cost defined for feature: %', p_feature_key;
  END IF;
  
  -- Calculate current balance
  SELECT COALESCE(SUM(amount), 0) INTO v_current_balance
  FROM user_credits
  WHERE user_id = p_user_id AND farm_id = p_farm_id;
  
  IF v_current_balance < v_credit_cost THEN
    RAISE EXCEPTION 'Insufficient credits. Need % but have %', v_credit_cost, v_current_balance;
  END IF;
  
  -- Deduct credits
  INSERT INTO user_credits (user_id, farm_id, amount, reason)
  VALUES (p_user_id, p_farm_id, -v_credit_cost, 'Unlock feature: ' || p_feature_key);
  
  -- Unlock the feature
  INSERT INTO farm_features (farm_id, module_id, unlocked_by_user_id, is_active)
  VALUES (p_farm_id, v_module_id, p_user_id, TRUE)
  ON CONFLICT (farm_id, module_id) 
  DO UPDATE SET is_active = TRUE, unlocked_date = CURRENT_TIMESTAMP;
  
  RETURN TRUE;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.unlock_feature_with_credits(UUID, VARCHAR, UUID) TO authenticated;