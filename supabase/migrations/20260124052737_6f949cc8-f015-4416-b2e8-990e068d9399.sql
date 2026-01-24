-- ============================================
-- RLS POLICY AUDIT: Fix Privacy-Leaking Policies
-- ============================================
-- Problem: {public} role matches ALL users, not just anonymous
-- Solution: Use {anon} for public-facing content policies

-- 1. FARMS: Remove duplicate policy (anon policy already exists)
DROP POLICY IF EXISTS "Public can view farm name for shared content" ON public.farms;

-- 2. FARM_BIRDS: Recreate with correct role
DROP POLICY IF EXISTS "Anyone can view public indexable birds" ON public.farm_birds;
CREATE POLICY "Anonymous can view public indexable birds"
ON public.farm_birds
FOR SELECT
TO anon
USING (is_public_indexable = true AND is_publicly_shareable = true);

-- 3. FLOCKS: Recreate with correct role
DROP POLICY IF EXISTS "Anyone can view public indexable flocks" ON public.flocks;
CREATE POLICY "Anonymous can view public indexable flocks"
ON public.flocks
FOR SELECT
TO anon
USING (is_public_indexable = true AND is_publicly_shareable = true);