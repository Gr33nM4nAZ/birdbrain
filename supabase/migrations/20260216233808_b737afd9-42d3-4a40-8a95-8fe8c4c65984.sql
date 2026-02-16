
-- Track Smart Mode (AI voice parsing) usage per user per month
CREATE TABLE public.smart_mode_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL, -- e.g. '2026-02'
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, farm_id, month_key)
);

-- Enable RLS
ALTER TABLE public.smart_mode_usage ENABLE ROW LEVEL SECURITY;

-- Users can read their own usage
CREATE POLICY "Users can view own Smart Mode usage"
ON public.smart_mode_usage
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own usage
CREATE POLICY "Users can insert own Smart Mode usage"
ON public.smart_mode_usage
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own usage
CREATE POLICY "Users can update own Smart Mode usage"
ON public.smart_mode_usage
FOR UPDATE
USING (auth.uid() = user_id);

-- Super admins can see all usage
CREATE POLICY "Super admins can view all Smart Mode usage"
ON public.smart_mode_usage
FOR SELECT
USING (public.is_super_admin(auth.uid()));

-- Index for fast lookups
CREATE INDEX idx_smart_mode_usage_user_month ON public.smart_mode_usage (user_id, month_key);

-- Function to increment usage and return new count (atomic)
CREATE OR REPLACE FUNCTION public.increment_smart_mode_usage(_farm_id uuid)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _month_key TEXT;
  _new_count INTEGER;
BEGIN
  _month_key := to_char(CURRENT_TIMESTAMP, 'YYYY-MM');
  
  INSERT INTO public.smart_mode_usage (user_id, farm_id, month_key, usage_count)
  VALUES (auth.uid(), _farm_id, _month_key, 1)
  ON CONFLICT (user_id, farm_id, month_key)
  DO UPDATE SET usage_count = smart_mode_usage.usage_count + 1, updated_at = now()
  RETURNING usage_count INTO _new_count;
  
  RETURN _new_count;
END;
$$;
