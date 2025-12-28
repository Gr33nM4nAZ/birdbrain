-- Add columns to farm_breeds for comprehensive custom breed data and crossbreeding support

-- Species and parent lineage
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS species_group VARCHAR(50);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS sire_breed_id UUID REFERENCES public.farm_breeds(id) ON DELETE SET NULL;
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS dam_breed_id UUID REFERENCES public.farm_breeds(id) ON DELETE SET NULL;

-- Purpose and appearance
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS primary_purpose VARCHAR(100);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS recognized_color_varieties TEXT;
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Physical characteristics
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS avg_male_weight_kg NUMERIC(5,2);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS avg_female_weight_kg NUMERIC(5,2);

-- Egg production
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS eggs_per_year_estimate INTEGER;
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS egg_size VARCHAR(50);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS egg_shell_color VARCHAR(100);

-- Temperament and care
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS temperament_summary TEXT;
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS noise_level VARCHAR(50);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS broodiness_tendency VARCHAR(50);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS beginner_friendly BOOLEAN DEFAULT false;

-- Climate and incubation
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS heat_tolerance VARCHAR(50);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS cold_tolerance VARCHAR(50);
ALTER TABLE public.farm_breeds ADD COLUMN IF NOT EXISTS incubation_period_days INTEGER;