
-- Create voice_training_logs table for ML training data collection
CREATE TABLE public.voice_training_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  raw_transcript TEXT NOT NULL,
  parse_mode TEXT NOT NULL DEFAULT 'quick',
  parsed_commands JSONB,
  final_commands JSONB,
  was_corrected BOOLEAN DEFAULT FALSE,
  correction_type TEXT,
  available_colors TEXT[],
  available_boxes TEXT[],
  available_cartons TEXT[],
  confidence_score DOUBLE PRECISION DEFAULT 1.0,
  session_id UUID,
  duration_ms INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.voice_training_logs ENABLE ROW LEVEL SECURITY;

-- Farm members can insert their own logs
CREATE POLICY "Users can insert voice logs for their farms"
  ON public.voice_training_logs FOR INSERT
  WITH CHECK (user_has_farm_access(farm_id) AND user_id = auth.uid());

-- Farm members can view logs from their farms
CREATE POLICY "Users can view voice logs from their farms"
  ON public.voice_training_logs FOR SELECT
  USING (user_has_farm_access(farm_id));

-- Farm members can update their own logs (for adding final_commands)
CREATE POLICY "Users can update their own voice logs"
  ON public.voice_training_logs FOR UPDATE
  USING (user_id = auth.uid());

-- Super admins can view all logs for export
CREATE POLICY "Super admins can view all voice logs"
  ON public.voice_training_logs FOR SELECT
  USING (is_super_admin());

-- Indexes for analytics queries
CREATE INDEX idx_voice_training_logs_farm_id ON public.voice_training_logs(farm_id);
CREATE INDEX idx_voice_training_logs_created_at ON public.voice_training_logs(created_at);
CREATE INDEX idx_voice_training_logs_was_corrected ON public.voice_training_logs(was_corrected);
CREATE INDEX idx_voice_training_logs_session_id ON public.voice_training_logs(session_id);
