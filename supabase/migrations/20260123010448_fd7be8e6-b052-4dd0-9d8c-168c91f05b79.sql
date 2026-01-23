-- Create upgrade_pricing table for admin-configurable pricing
CREATE TABLE public.upgrade_pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key TEXT UNIQUE NOT NULL,
  feature_name TEXT NOT NULL,
  monthly_price TEXT NOT NULL,
  yearly_price TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.upgrade_pricing ENABLE ROW LEVEL SECURITY;

-- Public read access (all users can see pricing)
CREATE POLICY "Anyone can view upgrade pricing" 
ON public.upgrade_pricing 
FOR SELECT 
USING (true);

-- Only super admins can modify (checked via is_super_admin function)
CREATE POLICY "Super admins can manage upgrade pricing" 
ON public.upgrade_pricing 
FOR ALL 
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

-- Insert default pricing values
INSERT INTO public.upgrade_pricing (feature_key, feature_name, monthly_price, yearly_price, description, sort_order) VALUES
('birds', 'More Birds', '$3/mo', '$24/yr', 'Add more birds to your farm', 1),
('breeds', 'More Breeds', '$3/mo', '$24/yr', 'Track additional breed varieties', 2),
('housing', 'More Housing', '$3/mo', '$24/yr', 'Add more coops, pens, and enclosures', 3),
('flocks', 'More Flocks', '$3/mo', '$24/yr', 'Create additional flock groupings', 4),
('team_members', 'More Team Members', '$1/mo per user', '$9/yr', 'Add team members to your farm', 5),
('duties', 'Duties & Gamification', '$5/mo', '$48/yr', 'Unlock task management and gamification features', 6),
('incubation', 'Incubation & Hatching', '$5/mo', '$48/yr', 'Track incubation batches and hatch rates', 7),
('brooders', 'Brooders & Nursery', '$5/mo', '$48/yr', 'Manage brooder units and chick development', 8),
('nesting_boxes', 'More Nesting Boxes', '$3/mo', '$24/yr', 'Add more nesting box tracking', 9),
('cartons', 'More Cartons', '$3/mo', '$24/yr', 'Track additional egg cartons', 10),
('sales', 'Sales Tracking', '$3/mo', '$24/yr', 'Unlock sales and revenue tracking', 11),
('expenses', 'Expense Tracking', '$3/mo', '$24/yr', 'Track farm expenses and budgets', 12);

-- Create trigger for updated_at
CREATE TRIGGER update_upgrade_pricing_updated_at
BEFORE UPDATE ON public.upgrade_pricing
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();