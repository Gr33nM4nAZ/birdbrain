-- Phase 1: Enable duties for free users with weekly limit
ALTER TABLE subscription_plans 
ADD COLUMN IF NOT EXISTS max_scheduled_duties_per_week INTEGER;

-- Set limits: Free = 14, others = NULL (unlimited)
UPDATE subscription_plans 
SET features = COALESCE(features, '{}'::jsonb) || '{"duties_enabled": true}'::jsonb,
    max_scheduled_duties_per_week = 14
WHERE plan_name = 'Free';

-- Ensure paid plans have no limit (NULL = unlimited)
UPDATE subscription_plans 
SET max_scheduled_duties_per_week = NULL 
WHERE plan_name != 'Free';

-- Phase 2: Create notifications table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  farm_id UUID REFERENCES farms(id) ON DELETE CASCADE,
  
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT,
  action_url TEXT,
  
  related_duty_instance_id UUID REFERENCES duty_instances(id) ON DELETE SET NULL,
  
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS for notifications
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own notifications"
  ON notifications FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications"
  ON notifications FOR INSERT WITH CHECK (true);

-- Enable realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- Create notification_preferences table
CREATE TABLE public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- In-app preferences
  duty_reminders BOOLEAN DEFAULT TRUE,
  duty_assigned BOOLEAN DEFAULT TRUE,
  duty_overdue BOOLEAN DEFAULT TRUE,
  
  -- Email preferences
  email_duty_reminders BOOLEAN DEFAULT TRUE,
  email_duty_assigned BOOLEAN DEFAULT TRUE,
  email_digest_enabled BOOLEAN DEFAULT FALSE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id)
);

-- RLS for notification_preferences
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own preferences"
  ON notification_preferences FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own preferences"
  ON notification_preferences FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own preferences"
  ON notification_preferences FOR UPDATE USING (user_id = auth.uid());

-- Index for faster queries
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);