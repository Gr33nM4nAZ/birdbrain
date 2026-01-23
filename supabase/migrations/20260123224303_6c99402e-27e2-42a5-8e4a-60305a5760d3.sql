-- Add limit_bonus column to feature_modules table
ALTER TABLE public.feature_modules 
ADD COLUMN IF NOT EXISTS limit_bonus INTEGER DEFAULT 0;

-- Set default limit bonuses for capacity-related features
UPDATE public.feature_modules SET limit_bonus = 25 WHERE module_key = 'birds';
UPDATE public.feature_modules SET limit_bonus = 10 WHERE module_key = 'breeds';
UPDATE public.feature_modules SET limit_bonus = 10 WHERE module_key = 'housing';
UPDATE public.feature_modules SET limit_bonus = 5 WHERE module_key = 'team_members';
UPDATE public.feature_modules SET limit_bonus = 10 WHERE module_key = 'flocks';
UPDATE public.feature_modules SET limit_bonus = 5 WHERE module_key = 'nesting_boxes';
UPDATE public.feature_modules SET limit_bonus = 10 WHERE module_key = 'cartons';