import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Users, CheckCircle } from 'lucide-react';

export default function Join() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [referrerName, setReferrerName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const referralCode = searchParams.get('ref');

  useEffect(() => {
    const validateAndStore = async () => {
      if (!referralCode) {
        setError('No referral code provided');
        setLoading(false);
        return;
      }

      // Validate the referral code
      const { data, error: rpcError } = await supabase
        .rpc('get_farm_by_referral_code', { _code: referralCode });

      if (rpcError || !data || data.length === 0) {
        setError('Invalid referral code');
        setLoading(false);
        return;
      }

      // Store the referral code in localStorage for use after signup
      localStorage.setItem('birdbrain_referral_code', referralCode.toUpperCase());
      setReferrerName(data[0].farm_name);
      setLoading(false);
    };

    validateAndStore();
  }, [referralCode]);

  const handleContinue = () => {
    navigate('/auth?tab=signup');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="mt-2 text-muted-foreground">Validating referral...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Invalid Referral</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button onClick={() => navigate('/auth')}>
              Continue to Sign Up
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
            <Users className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">You've Been Invited!</CardTitle>
          <CardDescription className="text-base">
            <span className="font-semibold text-foreground">{referrerName}</span> has invited you to join BirdBrain
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <p className="text-sm text-muted-foreground">
                Track and manage your flock with ease
              </p>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <p className="text-sm text-muted-foreground">
                Monitor egg production and incubation
              </p>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <p className="text-sm text-muted-foreground">
                Collaborate with your farm team
              </p>
            </div>
          </div>
          
          <Button onClick={handleContinue} className="w-full" size="lg">
            Create Your Account
          </Button>
          
          <p className="text-xs text-center text-muted-foreground">
            Your referral from {referrerName} will be applied automatically
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
