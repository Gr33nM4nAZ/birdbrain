
-- Add skipped_reason column to duty_instances
ALTER TABLE public.duty_instances
ADD COLUMN IF NOT EXISTS skipped_reason TEXT;

-- Note: status is a TEXT column without a CHECK constraint, so 'skipped' can be used directly
-- No enum alteration needed
