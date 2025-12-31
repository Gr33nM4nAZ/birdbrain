-- Add sidebar_state column to profiles table for persisting sidebar open/closed state
ALTER TABLE public.profiles 
ADD COLUMN sidebar_state JSONB DEFAULT '{}'::jsonb;