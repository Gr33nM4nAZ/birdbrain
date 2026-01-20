-- Add featured and display_order columns for breed spotlight
ALTER TABLE public.global_breeds 
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- Create public RLS policy for anonymous breed viewing
CREATE POLICY "Anyone can view global breeds"
ON public.global_breeds FOR SELECT
USING (true);