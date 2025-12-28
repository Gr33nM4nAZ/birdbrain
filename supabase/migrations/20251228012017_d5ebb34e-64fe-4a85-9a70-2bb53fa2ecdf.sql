-- MODULE 2: AUTHENTICATION, ROLES, AND PERMISSIONS (THE ACCESS LAYER)
-- Adapted for existing Supabase auth.users integration

-- 1. Create app_role enum for the 8 defined roles
CREATE TYPE public.app_role AS ENUM (
    'owner',       -- Full control, created the farm
    'admin',       -- Nearly full control, delegated by owner
    'manager',     -- Manages day-to-day operations
    'farm_hand',   -- Performs assigned duties
    'contractor',  -- External workers, limited access
    'recruit',     -- New/training users
    'sponsor',     -- Financial backers, view access
    'customer'     -- End customers, very limited access
);

-- 2. Permissions Table (Granular actions)
CREATE TABLE public.permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    permission_key VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    category VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Role Permissions (Mapping roles to permissions)
CREATE TABLE public.role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role public.app_role NOT NULL,
    permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (role, permission_id)
);

-- 4. Farm Users (Linking users to farms and assigning roles)
CREATE TABLE public.farm_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role public.app_role NOT NULL DEFAULT 'recruit',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    invited_by UUID REFERENCES auth.users(id),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, user_id)
);

-- 5. Subscription Plans (For Free/Paid Tiers)
CREATE TABLE public.subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_name VARCHAR(50) NOT NULL UNIQUE,
    max_birds INTEGER,
    max_farms INTEGER DEFAULT 1,
    max_profile_media INTEGER,
    max_hosted_videos_per_bird INTEGER,
    price_monthly NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    features JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. User Subscriptions (Linking users to their current plan)
CREATE TABLE public.user_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    trial_ends_at DATE,
    payment_status VARCHAR(50),
    stripe_subscription_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Enable RLS on all new tables
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

-- 8. Create security definer functions for role/permission checks

-- Check if user has a specific role on a farm
CREATE OR REPLACE FUNCTION public.user_has_farm_role(
    _farm_id UUID, 
    _role public.app_role
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.farm_users
        WHERE farm_id = _farm_id 
        AND user_id = auth.uid()
        AND role = _role
        AND is_active = TRUE
    )
$$;

-- Check if user has ANY of the specified roles on a farm
CREATE OR REPLACE FUNCTION public.user_has_any_farm_role(
    _farm_id UUID, 
    _roles public.app_role[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.farm_users
        WHERE farm_id = _farm_id 
        AND user_id = auth.uid()
        AND role = ANY(_roles)
        AND is_active = TRUE
    )
$$;

-- Check if user has a specific permission on a farm
CREATE OR REPLACE FUNCTION public.user_has_farm_permission(
    _farm_id UUID,
    _permission_key VARCHAR
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.farm_users fu
        JOIN public.role_permissions rp ON rp.role = fu.role
        JOIN public.permissions p ON p.id = rp.permission_id
        WHERE fu.farm_id = _farm_id 
        AND fu.user_id = auth.uid()
        AND fu.is_active = TRUE
        AND p.permission_key = _permission_key
    )
$$;

-- Get user's role on a specific farm
CREATE OR REPLACE FUNCTION public.get_user_farm_role(_farm_id UUID)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.farm_users
    WHERE farm_id = _farm_id 
    AND user_id = auth.uid()
    AND is_active = TRUE
    LIMIT 1
$$;

-- Check if user has access to a farm (owner OR farm_users member)
CREATE OR REPLACE FUNCTION public.user_has_farm_access(_farm_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.farms
        WHERE id = _farm_id AND owner_user_id = auth.uid()
    ) OR EXISTS (
        SELECT 1 FROM public.farm_users
        WHERE farm_id = _farm_id 
        AND user_id = auth.uid()
        AND is_active = TRUE
    )
$$;

-- 9. RLS Policies for permissions (read-only reference data)
CREATE POLICY "Authenticated users can view permissions"
ON public.permissions
FOR SELECT
TO authenticated
USING (true);

-- 10. RLS Policies for role_permissions (read-only reference data)
CREATE POLICY "Authenticated users can view role permissions"
ON public.role_permissions
FOR SELECT
TO authenticated
USING (true);

-- 11. RLS Policies for farm_users
CREATE POLICY "Users can view farm members for farms they have access to"
ON public.farm_users
FOR SELECT
TO authenticated
USING (user_has_farm_access(farm_id));

CREATE POLICY "Owners and admins can insert farm users"
ON public.farm_users
FOR INSERT
TO authenticated
WITH CHECK (
    user_has_any_farm_role(farm_id, ARRAY['owner', 'admin']::app_role[])
    OR user_owns_farm(farm_id)
);

CREATE POLICY "Owners and admins can update farm users"
ON public.farm_users
FOR UPDATE
TO authenticated
USING (
    user_has_any_farm_role(farm_id, ARRAY['owner', 'admin']::app_role[])
    OR user_owns_farm(farm_id)
);

CREATE POLICY "Owners can delete farm users"
ON public.farm_users
FOR DELETE
TO authenticated
USING (
    user_has_farm_role(farm_id, 'owner')
    OR user_owns_farm(farm_id)
);

-- 12. RLS Policies for subscription_plans (public read for active plans)
CREATE POLICY "Anyone can view active subscription plans"
ON public.subscription_plans
FOR SELECT
TO authenticated
USING (is_active = TRUE);

-- 13. RLS Policies for user_subscriptions
CREATE POLICY "Users can view their own subscriptions"
ON public.user_subscriptions
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own subscriptions"
ON public.user_subscriptions
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own subscriptions"
ON public.user_subscriptions
FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

-- 14. Trigger to auto-create farm_users entry when farm is created
CREATE OR REPLACE FUNCTION public.handle_new_farm()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.farm_users (farm_id, user_id, role, is_active)
    VALUES (NEW.id, NEW.owner_user_id, 'owner', TRUE);
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_farm_created
    AFTER INSERT ON public.farms
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_farm();

-- 15. Trigger for updated_at on farm_users
CREATE TRIGGER update_farm_users_updated_at
    BEFORE UPDATE ON public.farm_users
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 16. Trigger for updated_at on subscription_plans
CREATE TRIGGER update_subscription_plans_updated_at
    BEFORE UPDATE ON public.subscription_plans
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 17. Trigger for updated_at on user_subscriptions
CREATE TRIGGER update_user_subscriptions_updated_at
    BEFORE UPDATE ON public.user_subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 18. Create indexes for performance
CREATE INDEX idx_farm_users_farm_id ON public.farm_users(farm_id);
CREATE INDEX idx_farm_users_user_id ON public.farm_users(user_id);
CREATE INDEX idx_farm_users_role ON public.farm_users(role);
CREATE INDEX idx_role_permissions_role ON public.role_permissions(role);
CREATE INDEX idx_user_subscriptions_user_id ON public.user_subscriptions(user_id);
CREATE INDEX idx_permissions_category ON public.permissions(category);