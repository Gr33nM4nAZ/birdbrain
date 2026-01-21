-- Create founding member applications table
CREATE TABLE public.founding_member_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  reason TEXT,
  how_found TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'whitelisted', 'rejected', 'claimed')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  whitelisted_at TIMESTAMPTZ,
  claimed_at TIMESTAMPTZ,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE public.founding_member_applications ENABLE ROW LEVEL SECURITY;

-- Anyone can insert applications (public form)
CREATE POLICY "Anyone can submit applications"
ON public.founding_member_applications
FOR INSERT
WITH CHECK (true);

-- Super admins can view all applications
CREATE POLICY "Super admins can view all applications"
ON public.founding_member_applications
FOR SELECT
USING (is_super_admin(auth.uid()));

-- Super admins can update applications
CREATE POLICY "Super admins can update applications"
ON public.founding_member_applications
FOR UPDATE
USING (is_super_admin(auth.uid()));

-- Super admins can delete applications
CREATE POLICY "Super admins can delete applications"
ON public.founding_member_applications
FOR DELETE
USING (is_super_admin(auth.uid()));

-- Create updated_at trigger
CREATE TRIGGER update_founding_member_applications_updated_at
BEFORE UPDATE ON public.founding_member_applications
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Update the auto_assign_founding_member function to check whitelist
CREATE OR REPLACE FUNCTION public.auto_assign_founding_member()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  founding_plan_id UUID;
  free_plan_id UUID;
  slots_remaining INTEGER;
  user_email TEXT;
  app_record RECORD;
BEGIN
  -- Get the user's email from auth.users
  SELECT email INTO user_email FROM auth.users WHERE id = NEW.id;
  
  -- Check if this email is whitelisted
  SELECT * INTO app_record 
  FROM founding_member_applications 
  WHERE email = user_email AND status = 'whitelisted';
  
  -- If not whitelisted, assign Free plan
  IF app_record IS NULL THEN
    SELECT id INTO free_plan_id FROM subscription_plans WHERE plan_name = 'Free' LIMIT 1;
    
    IF free_plan_id IS NOT NULL THEN
      INSERT INTO user_subscriptions (user_id, plan_id, status, start_date)
      VALUES (NEW.id, free_plan_id, 'active', CURRENT_DATE);
    END IF;
    
    RETURN NEW;
  END IF;
  
  -- Get remaining slots
  SELECT (total_slots - claimed_count) INTO slots_remaining
  FROM founding_member_slots
  ORDER BY created_at DESC
  LIMIT 1;
  
  -- If slots available and whitelisted, assign Founding Member
  IF slots_remaining > 0 THEN
    SELECT id INTO founding_plan_id FROM subscription_plans WHERE plan_name = 'Founding Member' LIMIT 1;
    
    IF founding_plan_id IS NOT NULL THEN
      INSERT INTO user_subscriptions (user_id, plan_id, status, start_date)
      VALUES (NEW.id, founding_plan_id, 'active', CURRENT_DATE);
      
      -- Update slots counter
      UPDATE founding_member_slots SET claimed_count = claimed_count + 1;
      
      -- Mark application as claimed
      UPDATE founding_member_applications 
      SET status = 'claimed', 
          claimed_at = NOW(), 
          user_id = NEW.id,
          updated_at = NOW()
      WHERE id = app_record.id;
      
      RETURN NEW;
    END IF;
  END IF;
  
  -- Fallback to Free plan if no slots or no founding plan
  SELECT id INTO free_plan_id FROM subscription_plans WHERE plan_name = 'Free' LIMIT 1;
  
  IF free_plan_id IS NOT NULL THEN
    INSERT INTO user_subscriptions (user_id, plan_id, status, start_date)
    VALUES (NEW.id, free_plan_id, 'active', CURRENT_DATE);
  END IF;
  
  RETURN NEW;
END;
$$;