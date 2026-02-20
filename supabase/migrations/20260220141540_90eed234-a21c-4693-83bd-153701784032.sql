
-- Fix RLS policies on incubation_batch_eggs to include manager role
DROP POLICY IF EXISTS "Users can create batch eggs for their farms" ON incubation_batch_eggs;
CREATE POLICY "Users can create batch eggs for their farms" ON incubation_batch_eggs
  FOR INSERT WITH CHECK (
    user_owns_farm(farm_id)
    OR user_has_any_farm_role(farm_id, ARRAY['admin','manager']::app_role[])
  );

DROP POLICY IF EXISTS "Users can update batch eggs from their farms" ON incubation_batch_eggs;
CREATE POLICY "Users can update batch eggs from their farms" ON incubation_batch_eggs
  FOR UPDATE USING (
    user_owns_farm(farm_id)
    OR user_has_any_farm_role(farm_id, ARRAY['admin','manager']::app_role[])
  );

DROP POLICY IF EXISTS "Users can delete batch eggs from their farms" ON incubation_batch_eggs;
CREATE POLICY "Users can delete batch eggs from their farms" ON incubation_batch_eggs
  FOR DELETE USING (
    user_owns_farm(farm_id)
    OR user_has_any_farm_role(farm_id, ARRAY['admin','manager']::app_role[])
  );
