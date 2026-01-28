
-- Fix 1: Remove the anonymous farms policy so anonymous users cannot access farms table directly
-- They should only access farm info through the farms_public_info view or get_public_farm_name function
DROP POLICY IF EXISTS "Anonymous users can view farms with public content" ON public.farms;

-- Fix 2: Fix the notifications INSERT policy to require authentication
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;

-- Create a new policy that only allows authenticated users to insert notifications
CREATE POLICY "Authenticated users and system can insert notifications"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Also allow service role (for edge functions) to insert notifications
CREATE POLICY "Service role can insert notifications"
ON public.notifications
FOR INSERT
TO service_role
WITH CHECK (true);
