-- Fix: Replace overly permissive UPDATE policy with proper SECURITY DEFINER function control
-- The trigger function already uses SECURITY DEFINER, so we can restrict direct updates

DROP POLICY IF EXISTS "System can update founding slots" ON founding_member_slots;

-- No direct updates allowed - only the trigger function can update (via SECURITY DEFINER)
-- This removes the security warning while keeping functionality intact