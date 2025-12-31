-- Create expense_categories table for customizable categories per farm
CREATE TABLE public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  color VARCHAR(50) NOT NULL DEFAULT 'bg-gray-500',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(farm_id, name)
);

-- Enable RLS
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Farm owners can manage their categories
CREATE POLICY "Users can view categories for their farms"
ON public.expense_categories FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm owners can create categories"
ON public.expense_categories FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Farm owners can update categories"
ON public.expense_categories FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Farm owners can delete categories"
ON public.expense_categories FOR DELETE
USING (public.user_owns_farm(farm_id));

-- Add trigger for updated_at
CREATE TRIGGER update_expense_categories_updated_at
BEFORE UPDATE ON public.expense_categories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();