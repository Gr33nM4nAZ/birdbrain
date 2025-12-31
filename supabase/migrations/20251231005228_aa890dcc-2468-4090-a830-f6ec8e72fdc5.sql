-- Add foreign key constraint from farm_users.user_id to profiles.id
-- This enables proper joins between farm_users and profiles
ALTER TABLE public.farm_users
ADD CONSTRAINT farm_users_user_id_profiles_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;