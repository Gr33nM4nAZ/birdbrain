-- Create farm_invitations table for pending team invitations
CREATE TABLE public.farm_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role app_role NOT NULL DEFAULT 'recruit',
    invited_by UUID NOT NULL,
    status VARCHAR NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired', 'cancelled')),
    token UUID NOT NULL DEFAULT gen_random_uuid(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days'),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, email)
);

-- Create index for token lookups
CREATE INDEX idx_farm_invitations_token ON public.farm_invitations(token);

-- Enable RLS
ALTER TABLE public.farm_invitations ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Only farm owners and admins can manage invitations
CREATE POLICY "Farm owners and admins can view invitations"
ON public.farm_invitations FOR SELECT
USING (
    user_has_any_farm_role(farm_id, ARRAY['owner'::app_role, 'admin'::app_role])
    OR user_owns_farm(farm_id)
);

CREATE POLICY "Farm owners and admins can create invitations"
ON public.farm_invitations FOR INSERT
WITH CHECK (
    user_has_any_farm_role(farm_id, ARRAY['owner'::app_role, 'admin'::app_role])
    OR user_owns_farm(farm_id)
);

CREATE POLICY "Farm owners and admins can update invitations"
ON public.farm_invitations FOR UPDATE
USING (
    user_has_any_farm_role(farm_id, ARRAY['owner'::app_role, 'admin'::app_role])
    OR user_owns_farm(farm_id)
);

CREATE POLICY "Farm owners and admins can delete invitations"
ON public.farm_invitations FOR DELETE
USING (
    user_has_any_farm_role(farm_id, ARRAY['owner'::app_role, 'admin'::app_role])
    OR user_owns_farm(farm_id)
);

-- Create a function to look up invitation by token (for accepting invites - no auth required)
CREATE OR REPLACE FUNCTION public.get_invitation_by_token(_token uuid)
RETURNS TABLE (
    id uuid,
    farm_id uuid,
    farm_name varchar,
    email text,
    role app_role,
    status varchar,
    expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT 
        fi.id,
        fi.farm_id,
        f.farm_name,
        fi.email,
        fi.role,
        fi.status,
        fi.expires_at
    FROM public.farm_invitations fi
    JOIN public.farms f ON f.id = fi.farm_id
    WHERE fi.token = _token
    LIMIT 1
$$;

-- Create a function to accept an invitation (creates farm_user record)
CREATE OR REPLACE FUNCTION public.accept_farm_invitation(_token uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    _invitation record;
    _user_email text;
    _result json;
BEGIN
    -- Get the current user's email
    SELECT email INTO _user_email FROM auth.users WHERE id = auth.uid();
    
    IF _user_email IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get the invitation
    SELECT * INTO _invitation FROM public.farm_invitations 
    WHERE token = _token;
    
    IF _invitation IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Invitation not found');
    END IF;
    
    IF _invitation.status != 'pending' THEN
        RETURN json_build_object('success', false, 'error', 'Invitation is no longer valid');
    END IF;
    
    IF _invitation.expires_at < NOW() THEN
        UPDATE public.farm_invitations SET status = 'expired' WHERE id = _invitation.id;
        RETURN json_build_object('success', false, 'error', 'Invitation has expired');
    END IF;
    
    IF LOWER(_user_email) != LOWER(_invitation.email) THEN
        RETURN json_build_object('success', false, 'error', 'This invitation was sent to a different email address');
    END IF;
    
    -- Check if user is already a member
    IF EXISTS (SELECT 1 FROM public.farm_users WHERE farm_id = _invitation.farm_id AND user_id = auth.uid()) THEN
        UPDATE public.farm_invitations SET status = 'accepted' WHERE id = _invitation.id;
        RETURN json_build_object('success', true, 'message', 'You are already a member of this farm', 'farm_id', _invitation.farm_id);
    END IF;
    
    -- Create the farm_users record
    INSERT INTO public.farm_users (farm_id, user_id, role, invited_by, is_active)
    VALUES (_invitation.farm_id, auth.uid(), _invitation.role, _invitation.invited_by, true);
    
    -- Update invitation status
    UPDATE public.farm_invitations SET status = 'accepted', updated_at = NOW() WHERE id = _invitation.id;
    
    RETURN json_build_object('success', true, 'message', 'Successfully joined the farm', 'farm_id', _invitation.farm_id);
END;
$$;