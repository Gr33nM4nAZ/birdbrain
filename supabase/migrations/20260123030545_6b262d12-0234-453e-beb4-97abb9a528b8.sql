-- Add credit_cost column to upgrade_pricing table
ALTER TABLE public.upgrade_pricing
ADD COLUMN credit_cost INTEGER DEFAULT 0;

-- Update existing rows with suggested credit costs
UPDATE public.upgrade_pricing SET credit_cost = 50 WHERE feature_key = 'birds';
UPDATE public.upgrade_pricing SET credit_cost = 50 WHERE feature_key = 'breeds';
UPDATE public.upgrade_pricing SET credit_cost = 50 WHERE feature_key = 'housing';
UPDATE public.upgrade_pricing SET credit_cost = 25 WHERE feature_key = 'team_members';
UPDATE public.upgrade_pricing SET credit_cost = 150 WHERE feature_key = 'duties';
UPDATE public.upgrade_pricing SET credit_cost = 150 WHERE feature_key = 'incubation';
UPDATE public.upgrade_pricing SET credit_cost = 100 WHERE feature_key = 'brooders';
UPDATE public.upgrade_pricing SET credit_cost = 75 WHERE feature_key = 'nesting_boxes';
UPDATE public.upgrade_pricing SET credit_cost = 50 WHERE feature_key = 'cartons';
UPDATE public.upgrade_pricing SET credit_cost = 100 WHERE feature_key = 'sales';
UPDATE public.upgrade_pricing SET credit_cost = 100 WHERE feature_key = 'expenses';
UPDATE public.upgrade_pricing SET credit_cost = 100 WHERE feature_key = 'flocks';