-- Create admin_access_logs table for audit trail
CREATE TABLE public.admin_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_user_id UUID NOT NULL,
    action_type TEXT NOT NULL CHECK (action_type IN (
        'VIEW_ADMIN_DASHBOARD',
        'VIEW_ALL_FARMS',
        'VIEW_ALL_USERS', 
        'VIEW_USER_DETAIL',
        'VIEW_FARM_DETAIL',
        'MODIFY_SUPER_ADMIN',
        'UPDATE_REFERRAL_CONFIG',
        'MANAGE_APPLICATIONS',
        'MANAGE_BREEDS',
        'MANAGE_TIPS',
        'MANAGE_PRICING',
        'VIEW_AUDIT_LOG'
    )),
    target_id UUID,
    target_type TEXT,
    reason TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for efficient querying
CREATE INDEX idx_admin_access_logs_admin ON admin_access_logs(admin_user_id);
CREATE INDEX idx_admin_access_logs_action ON admin_access_logs(action_type);
CREATE INDEX idx_admin_access_logs_created ON admin_access_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.admin_access_logs ENABLE ROW LEVEL SECURITY;

-- Super admins can view all logs
CREATE POLICY "Super admins can view all logs"
ON public.admin_access_logs FOR SELECT
TO authenticated
USING (public.is_super_admin());

-- Super admins can insert their own logs
CREATE POLICY "Super admins can insert their own logs"
ON public.admin_access_logs FOR INSERT
TO authenticated
WITH CHECK (admin_user_id = auth.uid() AND public.is_super_admin());