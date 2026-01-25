-- Add duty_category to farm_duties for categorizing duty types
ALTER TABLE public.farm_duties
ADD COLUMN IF NOT EXISTS duty_category TEXT NOT NULL DEFAULT 'daily' CHECK (duty_category IN ('daily', 'health', 'cleaning', 'incubation'));

-- Add category-based notification preferences
ALTER TABLE public.notification_preferences
ADD COLUMN IF NOT EXISTS notify_daily_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS notify_health_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS notify_cleaning_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS notify_incubation_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS email_daily_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS email_health_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS email_cleaning_duties BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS email_incubation_duties BOOLEAN NOT NULL DEFAULT TRUE;

-- Add duty_category to global_duty_templates
ALTER TABLE public.global_duty_templates
ADD COLUMN IF NOT EXISTS duty_category TEXT NOT NULL DEFAULT 'daily' CHECK (duty_category IN ('daily', 'health', 'cleaning', 'incubation'));

-- Update existing templates with appropriate categories
UPDATE public.global_duty_templates SET duty_category = 'health' WHERE template_name ILIKE '%health%' OR template_name ILIKE '%check%';
UPDATE public.global_duty_templates SET duty_category = 'cleaning' WHERE template_name ILIKE '%clean%' OR template_name ILIKE '%wash%';
UPDATE public.global_duty_templates SET duty_category = 'incubation' WHERE template_name ILIKE '%incubat%' OR template_name ILIKE '%hatch%' OR template_name ILIKE '%turn%' OR template_name ILIKE '%egg%';

-- Create QR codes table for asset linking
CREATE TABLE IF NOT EXISTS public.qr_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('NESTING_BOX', 'HOUSING', 'BIRD', 'FLOCK', 'INCUBATOR', 'BROODER', 'FEED_STATION', 'WATER_STATION')),
  asset_id UUID NOT NULL,
  code_data TEXT UNIQUE NOT NULL,
  label TEXT,
  created_by_user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on qr_codes
ALTER TABLE public.qr_codes ENABLE ROW LEVEL SECURITY;

-- RLS policies for qr_codes
CREATE POLICY "Users can view QR codes for their farms" ON public.qr_codes
  FOR SELECT USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create QR codes for their farms" ON public.qr_codes
  FOR INSERT WITH CHECK (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can update QR codes for their farms" ON public.qr_codes
  FOR UPDATE USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can delete QR codes for their farms" ON public.qr_codes
  FOR DELETE USING (public.user_has_farm_access(farm_id));

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_qr_codes_code_data ON public.qr_codes(code_data);
CREATE INDEX IF NOT EXISTS idx_qr_codes_farm_asset ON public.qr_codes(farm_id, asset_type, asset_id);