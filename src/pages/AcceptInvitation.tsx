import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle, XCircle, AlertTriangle, Building2 } from 'lucide-react';

interface InvitationDetails {
  id: string;
  farm_id: string;
  farm_name: string;
  email: string;
  role: string;
  status: string;
  expires_at: string;
}

export default function AcceptInvitation() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  
  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Fetch invitation details
  useEffect(() => {
    const fetchInvitation = async () => {
      if (!token) {
        setError('Invalid invitation link');
        setLoading(false);
        return;
      }

      try {
        const { data, error: fetchError } = await supabase
          .rpc('get_invitation_by_token', { _token: token });

        if (fetchError) throw fetchError;

        if (!data || data.length === 0) {
          setError('Invitation not found');
          setLoading(false);
          return;
        }

        const inv = data[0];
        
        if (inv.status !== 'pending') {
          setError(`This invitation has already been ${inv.status}`);
          setLoading(false);
          return;
        }

        if (new Date(inv.expires_at) < new Date()) {
          setError('This invitation has expired');
          setLoading(false);
          return;
        }

        setInvitation(inv);
      } catch (err: any) {
        console.error('Error fetching invitation:', err);
        setError('Failed to load invitation details');
      } finally {
        setLoading(false);
      }
    };

    fetchInvitation();
  }, [token]);

  const handleAccept = async () => {
    if (!token || !user) return;

    setAccepting(true);
    setError(null);

    try {
      const { data, error: acceptError } = await supabase
        .rpc('accept_farm_invitation', { _token: token });

      if (acceptError) throw acceptError;

      const result = data as { success: boolean; error?: string; farm_id?: string; message?: string };

      if (!result.success) {
        setError(result.error || 'Failed to accept invitation');
        setAccepting(false);
        return;
      }

      setSuccess(true);
      
      // Redirect to farms page after a short delay
      setTimeout(() => {
        navigate('/farms');
      }, 2000);
    } catch (err: any) {
      console.error('Error accepting invitation:', err);
      setError(err.message || 'Failed to accept invitation');
      setAccepting(false);
    }
  };

  const formatRole = (role: string) => {
    return role
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // Show loading while checking auth or fetching invitation
  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="mt-4 text-muted-foreground">Loading invitation...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show error state
  if (error && !invitation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <XCircle className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle>Invalid Invitation</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button asChild>
              <Link to="/">Go to Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show success state
  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
            <CardTitle>Welcome to the Team!</CardTitle>
            <CardDescription>
              You've successfully joined {invitation?.farm_name}. Redirecting you now...
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    );
  }

  // User is not logged in - prompt to sign in
  if (!user && invitation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>You're Invited!</CardTitle>
            <CardDescription className="mt-2">
              You've been invited to join <strong>{invitation.farm_name}</strong> as a{' '}
              <strong>{formatRole(invitation.role)}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border bg-muted/50 p-4 text-center">
              <p className="text-sm text-muted-foreground">
                This invitation is for <strong>{invitation.email}</strong>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Please sign in or create an account with this email to continue.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button asChild className="w-full">
                <Link to={`/auth?redirect=/invite/${token}`}>
                  Sign In or Sign Up
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // User is logged in - show accept button
  if (user && invitation) {
    const emailMatches = user.email?.toLowerCase() === invitation.email.toLowerCase();

    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>You're Invited!</CardTitle>
            <CardDescription className="mt-2">
              You've been invited to join <strong>{invitation.farm_name}</strong> as a{' '}
              <strong>{formatRole(invitation.role)}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!emailMatches && (
              <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="text-sm">
                  <p className="font-medium text-amber-800 dark:text-amber-200">
                    Email mismatch
                  </p>
                  <p className="mt-1 text-amber-700 dark:text-amber-300">
                    This invitation was sent to <strong>{invitation.email}</strong>, but you're
                    signed in as <strong>{user.email}</strong>.
                  </p>
                  <p className="mt-2 text-amber-600 dark:text-amber-400">
                    Please sign in with the correct email to accept this invitation.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-center text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {emailMatches ? (
                <Button
                  onClick={handleAccept}
                  disabled={accepting}
                  className="w-full"
                >
                  {accepting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Accepting...
                    </>
                  ) : (
                    'Accept Invitation'
                  )}
                </Button>
              ) : (
                <Button asChild variant="outline" className="w-full">
                  <Link to={`/auth?redirect=/invite/${token}`}>
                    Sign In with Different Account
                  </Link>
                </Button>
              )}
              <Button asChild variant="ghost" className="w-full">
                <Link to="/farms">Go to My Farms</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}
