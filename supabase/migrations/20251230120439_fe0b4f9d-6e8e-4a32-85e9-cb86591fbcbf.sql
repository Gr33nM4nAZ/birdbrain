-- Add timezone column to farms table
ALTER TABLE public.farms ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'America/New_York';

-- Add comment for clarity
COMMENT ON COLUMN public.farms.timezone IS 'IANA timezone identifier (e.g., America/New_York, Europe/London)';