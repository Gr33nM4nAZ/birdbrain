-- =====================================================
-- MODULE 5: Commercial & Future Features
-- =====================================================

-- 1. Farm Expenses Table
CREATE TABLE public.farm_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category VARCHAR NOT NULL, -- 'Feed', 'Vet', 'Equipment', 'Marketing', 'Labor', 'Utilities', 'Other'
    description TEXT,
    amount NUMERIC(10, 2) NOT NULL,
    incurred_by_user_id UUID NOT NULL,
    receipt_url TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Sales Log Table
CREATE TABLE public.sales_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    sale_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    item_type VARCHAR NOT NULL CHECK (item_type IN ('bird', 'egg', 'chick', 'product', 'service')),
    item_description TEXT,
    related_bird_id UUID REFERENCES farm_birds(id) ON DELETE SET NULL,
    related_carton_id UUID REFERENCES cartons(id) ON DELETE SET NULL,
    quantity INT NOT NULL DEFAULT 1,
    price_per_unit NUMERIC(10, 2) NOT NULL,
    total_sale_amount NUMERIC(10, 2) NOT NULL,
    customer_name TEXT,
    customer_email TEXT,
    customer_phone TEXT,
    payment_method VARCHAR, -- 'cash', 'card', 'check', 'venmo', 'other'
    payment_status VARCHAR DEFAULT 'completed', -- 'pending', 'completed', 'refunded'
    sold_by_user_id UUID NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Presale Inventory Table (Dynamic Pricing)
CREATE TABLE public.presale_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    brooder_batch_id UUID REFERENCES brooder_batches(id) ON DELETE SET NULL,
    farm_breed_id UUID NOT NULL REFERENCES farm_breeds(id) ON DELETE CASCADE,
    title VARCHAR NOT NULL,
    description TEXT,
    quantity_available INT NOT NULL DEFAULT 0,
    quantity_reserved INT DEFAULT 0,
    presale_price NUMERIC(10, 2) NOT NULL, -- Price before hatch
    one_month_price NUMERIC(10, 2), -- Price after 1 month in brooder
    three_month_price NUMERIC(10, 2), -- Price after sexing
    available_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_by_user_id UUID NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (brooder_batch_id, farm_breed_id)
);

-- 4. Feature Modules Table (A La Carte System)
CREATE TABLE public.feature_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module_key VARCHAR UNIQUE NOT NULL, -- 'incubation', 'ai_assistant', 'web3_nft', 'advanced_analytics'
    module_name VARCHAR NOT NULL,
    description TEXT,
    credit_cost INT NOT NULL DEFAULT 0,
    monthly_cost NUMERIC(10, 2),
    is_premium BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    icon_name VARCHAR,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Farm Features Table (Links farms to unlocked features)
CREATE TABLE public.farm_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES feature_modules(id) ON DELETE CASCADE,
    unlocked_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    unlocked_by_user_id UUID NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, module_id)
);

-- 6. AI Troubleshooting Logs Table (Future Feature Hook)
CREATE TABLE public.ai_troubleshooting_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    user_query TEXT NOT NULL,
    ai_response TEXT NOT NULL,
    model_used VARCHAR,
    tokens_used INT,
    related_bird_id UUID REFERENCES farm_birds(id) ON DELETE SET NULL,
    related_housing_id UUID REFERENCES housing(id) ON DELETE SET NULL,
    related_flock_id UUID REFERENCES flocks(id) ON DELETE SET NULL,
    feedback_rating INT CHECK (feedback_rating >= 1 AND feedback_rating <= 5),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Social Share Templates Table (Future Feature Hook)
CREATE TABLE public.social_share_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_key VARCHAR UNIQUE NOT NULL, -- 'bird_trading_card', 'hatch_announcement', 'sale_listing'
    template_name VARCHAR NOT NULL,
    description TEXT,
    template_json JSONB, -- Defines layout and data fields
    preview_image_url TEXT,
    is_web3_compatible BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.farm_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presale_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_troubleshooting_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_share_templates ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS POLICIES FOR farm_expenses
-- =====================================================

CREATE POLICY "Users can view expenses from their farms"
ON public.farm_expenses FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create expenses for their farms"
ON public.farm_expenses FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update expenses from their farms"
ON public.farm_expenses FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete expenses from their farms"
ON public.farm_expenses FOR DELETE
USING (user_owns_farm(farm_id));

-- =====================================================
-- RLS POLICIES FOR sales_log
-- =====================================================

CREATE POLICY "Users can view sales from their farms"
ON public.sales_log FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create sales for their farms"
ON public.sales_log FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update sales from their farms"
ON public.sales_log FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete sales from their farms"
ON public.sales_log FOR DELETE
USING (user_owns_farm(farm_id));

-- =====================================================
-- RLS POLICIES FOR presale_inventory
-- =====================================================

CREATE POLICY "Users can view presales from their farms"
ON public.presale_inventory FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create presales for their farms"
ON public.presale_inventory FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update presales from their farms"
ON public.presale_inventory FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete presales from their farms"
ON public.presale_inventory FOR DELETE
USING (user_owns_farm(farm_id));

-- =====================================================
-- RLS POLICIES FOR feature_modules (Global read-only)
-- =====================================================

CREATE POLICY "Authenticated users can view feature modules"
ON public.feature_modules FOR SELECT
USING (true);

-- =====================================================
-- RLS POLICIES FOR farm_features
-- =====================================================

CREATE POLICY "Users can view features for their farms"
ON public.farm_features FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can unlock features for their farms"
ON public.farm_features FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update features for their farms"
ON public.farm_features FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can remove features from their farms"
ON public.farm_features FOR DELETE
USING (user_owns_farm(farm_id));

-- =====================================================
-- RLS POLICIES FOR ai_troubleshooting_logs
-- =====================================================

CREATE POLICY "Users can view AI logs from their farms"
ON public.ai_troubleshooting_logs FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create AI logs for their farms"
ON public.ai_troubleshooting_logs FOR INSERT
WITH CHECK (user_has_farm_access(farm_id));

-- =====================================================
-- RLS POLICIES FOR social_share_templates (Global read-only)
-- =====================================================

CREATE POLICY "Authenticated users can view share templates"
ON public.social_share_templates FOR SELECT
USING (true);

-- =====================================================
-- SEED DATA FOR FEATURE MODULES
-- =====================================================

INSERT INTO public.feature_modules (module_key, module_name, description, credit_cost, is_premium, icon_name, sort_order) VALUES
('incubation_system', 'Incubation System', 'Full incubator and brooder management with batch tracking', 0, FALSE, 'Thermometer', 1),
('advanced_analytics', 'Advanced Analytics', 'Detailed reports, charts, and insights for your farm', 50, TRUE, 'BarChart', 2),
('ai_assistant', 'AI Troubleshooting', 'Get AI-powered help with bird health and farm issues', 100, TRUE, 'Bot', 3),
('social_sharing', 'Social Sharing', 'Create beautiful trading cards and announcements', 25, TRUE, 'Share', 4),
('web3_nft', 'Web3 NFT Export', 'Export bird profiles as NFT trading cards', 200, TRUE, 'Sparkles', 5),
('marketplace', 'Marketplace Access', 'List birds and eggs on the BirdBrain marketplace', 75, TRUE, 'ShoppingBag', 6);

-- =====================================================
-- SEED DATA FOR SOCIAL SHARE TEMPLATES
-- =====================================================

INSERT INTO public.social_share_templates (template_key, template_name, description, is_web3_compatible, sort_order) VALUES
('bird_trading_card', 'Bird Trading Card', 'A collectible-style card featuring your bird', TRUE, 1),
('hatch_announcement', 'Hatch Announcement', 'Celebrate new arrivals with a shareable graphic', FALSE, 2),
('sale_listing', 'Sale Listing', 'Professional listing for birds or eggs', FALSE, 3),
('farm_stats', 'Farm Statistics', 'Show off your farm achievements', FALSE, 4);

-- =====================================================
-- TRIGGERS FOR updated_at
-- =====================================================

CREATE TRIGGER update_farm_expenses_updated_at
    BEFORE UPDATE ON public.farm_expenses
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_sales_log_updated_at
    BEFORE UPDATE ON public.sales_log
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_presale_inventory_updated_at
    BEFORE UPDATE ON public.presale_inventory
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_feature_modules_updated_at
    BEFORE UPDATE ON public.feature_modules
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_social_share_templates_updated_at
    BEFORE UPDATE ON public.social_share_templates
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();