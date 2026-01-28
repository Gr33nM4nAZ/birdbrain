-- Add default_farm_id column to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS default_farm_id UUID REFERENCES public.farms(id) ON DELETE SET NULL;