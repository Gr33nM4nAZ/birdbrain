-- Create poultry_tips table for tips & troubleshooting content
CREATE TABLE public.poultry_tips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Content
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  summary TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  featured_image_url TEXT,
  
  -- Categorization
  category TEXT NOT NULL CHECK (category IN (
    'HEALTH', 'BEHAVIOR', 'EGG_ISSUES', 'HOUSING', 
    'FEEDING', 'INCUBATION', 'PREDATORS', 'WEATHER', 'GENERAL'
  )),
  species_tags TEXT[] DEFAULT '{}',
  symptom_tags TEXT[] DEFAULT '{}',
  
  -- Engagement
  helpful_count INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  
  -- Admin control
  is_published BOOLEAN DEFAULT FALSE,
  is_featured BOOLEAN DEFAULT FALSE,
  display_order INTEGER,
  
  -- Metadata
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.poultry_tips ENABLE ROW LEVEL SECURITY;

-- Public read access for published tips
CREATE POLICY "Anyone can view published tips"
ON public.poultry_tips FOR SELECT
USING (is_published = TRUE);

-- Super admins can manage all tips
CREATE POLICY "Super admins can insert tips"
ON public.poultry_tips FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can update tips"
ON public.poultry_tips FOR UPDATE
TO authenticated
USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can delete tips"
ON public.poultry_tips FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- Create index for common queries
CREATE INDEX idx_poultry_tips_category ON public.poultry_tips(category);
CREATE INDEX idx_poultry_tips_published ON public.poultry_tips(is_published);
CREATE INDEX idx_poultry_tips_slug ON public.poultry_tips(slug);

-- Create updated_at trigger
CREATE TRIGGER update_poultry_tips_updated_at
BEFORE UPDATE ON public.poultry_tips
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();