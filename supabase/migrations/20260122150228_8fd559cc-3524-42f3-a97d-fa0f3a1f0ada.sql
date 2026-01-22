-- Add slug column for crawlable breed URLs
ALTER TABLE public.global_breeds
ADD COLUMN IF NOT EXISTS slug TEXT;

-- Backfill slugs from common_name (URL-safe)
UPDATE public.global_breeds
SET slug = lower(trim(both '-' from regexp_replace(coalesce(common_name,''), '[^a-zA-Z0-9]+', '-', 'g')))
WHERE slug IS NULL OR slug = '';

-- Resolve duplicates by appending an incrementing suffix
WITH ranked AS (
  SELECT id,
         slug,
         row_number() OVER (PARTITION BY slug ORDER BY common_name, id) AS rn
  FROM public.global_breeds
  WHERE slug IS NOT NULL AND slug <> ''
)
UPDATE public.global_breeds gb
SET slug = CASE WHEN ranked.rn = 1 THEN ranked.slug ELSE ranked.slug || '-' || ranked.rn END
FROM ranked
WHERE gb.id = ranked.id AND ranked.rn > 1;

-- Enforce required + unique
ALTER TABLE public.global_breeds
ALTER COLUMN slug SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS global_breeds_slug_key ON public.global_breeds (slug);
