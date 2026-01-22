-- Add public indexing columns to farm_birds
ALTER TABLE public.farm_birds 
ADD COLUMN IF NOT EXISTS is_public_indexable BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS public_slug TEXT;

-- Create unique index on public_slug (only for non-null values)
CREATE UNIQUE INDEX IF NOT EXISTS farm_birds_public_slug_key ON public.farm_birds (public_slug) WHERE public_slug IS NOT NULL;

-- Add public indexing columns to flocks as well for consistency
ALTER TABLE public.flocks 
ADD COLUMN IF NOT EXISTS is_public_indexable BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS public_slug TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS flocks_public_slug_key ON public.flocks (public_slug) WHERE public_slug IS NOT NULL;

-- RLS policy: Allow public read access to indexable birds
CREATE POLICY "Anyone can view public indexable birds"
ON public.farm_birds
FOR SELECT
USING (is_public_indexable = true AND is_publicly_shareable = true);

-- RLS policy: Allow public read access to indexable flocks
CREATE POLICY "Anyone can view public indexable flocks"
ON public.flocks
FOR SELECT
USING (is_public_indexable = true AND is_publicly_shareable = true);