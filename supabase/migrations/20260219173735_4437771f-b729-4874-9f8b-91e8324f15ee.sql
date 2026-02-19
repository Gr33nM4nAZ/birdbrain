ALTER TABLE public.incubation_batch_eggs
  ADD COLUMN IF NOT EXISTS sire_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dam_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sire_breed_id UUID REFERENCES public.farm_breeds(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dam_breed_id UUID REFERENCES public.farm_breeds(id) ON DELETE SET NULL;