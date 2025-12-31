-- Add share columns to farm_birds table
ALTER TABLE public.farm_birds 
ADD COLUMN share_token UUID UNIQUE DEFAULT gen_random_uuid(),
ADD COLUMN is_publicly_shareable BOOLEAN DEFAULT false;

-- Add share columns to flocks table
ALTER TABLE public.flocks 
ADD COLUMN share_token UUID UNIQUE DEFAULT gen_random_uuid(),
ADD COLUMN is_publicly_shareable BOOLEAN DEFAULT false;

-- Create index for faster lookups by share_token
CREATE INDEX idx_farm_birds_share_token ON public.farm_birds(share_token);
CREATE INDEX idx_flocks_share_token ON public.flocks(share_token);

-- Create RLS policy for public access to shared birds
CREATE POLICY "Anyone can view publicly shared birds"
ON public.farm_birds
FOR SELECT
TO anon, authenticated
USING (is_publicly_shareable = true);

-- Create RLS policy for public access to shared flocks
CREATE POLICY "Anyone can view publicly shared flocks"
ON public.flocks
FOR SELECT
TO anon, authenticated
USING (is_publicly_shareable = true);