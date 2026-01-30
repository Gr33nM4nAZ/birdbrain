import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles, Clock, Coins, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useUserCredits } from '@/hooks/useUserCredits';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface UpgradeComingSoonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  featureName: string;
  featureKey?: string;
  customPricing?: {
    monthly: string;
    yearly: string;
    credits?: number;
  };
  onUnlocked?: () => void;
}

export function UpgradeComingSoonDialog({
  open,
  onOpenChange,
  featureName,
  featureKey,
  customPricing,
  onUnlocked,
}: UpgradeComingSoonDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const { refetch: refetchSubscription } = useSubscription();
  const { balance, refetch: refetchCredits, loading: creditsLoading } = useUserCredits();
  const [unlocking, setUnlocking] = useState(false);
  
  const monthlyPrice = customPricing?.monthly || '$3/mo';
  const yearlyPrice = customPricing?.yearly || '$24/yr';
  const creditCost = customPricing?.credits || 0;
  const canUnlockWithCredits = creditCost > 0 && balance >= creditCost;

  const handleUnlockWithCredits = async () => {
    if (!canUnlockWithCredits || !featureKey || !user?.id || !currentFarm?.id) return;
    
    setUnlocking(true);
    try {
      // Call the RPC function to atomically unlock the feature
      const { error } = await supabase.rpc('unlock_feature_with_credits', {
        p_farm_id: currentFarm.id,
        p_feature_key: featureKey,
        p_user_id: user.id,
      });

      if (error) throw error;

      // Refetch credits and subscription to update UI
      await Promise.all([refetchCredits(), refetchSubscription()]);
      
      toast({
        title: 'Feature Unlocked! 🎉',
        description: `${featureName} is now available for your farm.`,
      });
      onUnlocked?.();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error unlocking feature:', error);
      toast({
        variant: 'destructive',
        title: 'Could not unlock',
        description: error.message || 'Please try again or contact support.',
      });
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="mx-auto w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center mb-2">
            <Lock className="h-6 w-6 text-accent" />
          </div>
          <AlertDialogTitle className="text-center">
            {featureName} Requires an Upgrade
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-center space-y-3">
              {/* Credit system hidden for MVP - tracking continues in backend */}
              {/* Credit Balance Display */}
              {/* {!creditsLoading && (
                <div className="flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <Coins className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-medium text-amber-600 dark:text-amber-400">
                    Your balance: {balance} credits
                  </span>
                </div>
              )} */}

              {/* Credit Unlock Option - Hidden for MVP */}
              {/* {creditCost > 0 && (
                <div className="py-3 border-b border-border">
                  <p className="text-sm mb-2">
                    Unlock <span className="font-medium text-foreground">{featureName}</span> for{' '}
                    <span className="font-bold text-amber-600 dark:text-amber-400">{creditCost} credits</span>
                  </p>
                  <Button 
                    onClick={handleUnlockWithCredits}
                    disabled={!canUnlockWithCredits || unlocking}
                    className="w-full gap-2"
                    variant={canUnlockWithCredits ? 'default' : 'outline'}
                  >
                    {unlocking ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Coins className="h-4 w-4" />
                    )}
                    {canUnlockWithCredits 
                      ? `Unlock with ${creditCost} Credits` 
                      : `Need ${creditCost - balance} more credits`}
                  </Button>
                </div>
              )} */}

              {/* Paid Plans Info */}
              <p className="text-sm">
                Or wait for paid plans starting at{' '}
                <span className="font-semibold text-foreground">{monthlyPrice}</span> or{' '}
                <span className="font-semibold text-foreground">{yearlyPrice}</span>.
              </p>
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>Paid upgrades coming soon!</span>
              </div>

              {/* Founding Tester CTA */}
              <p className="text-sm">
                Want <span className="font-medium text-foreground">unlimited access now</span>? Apply to become a{' '}
                <span className="text-accent font-semibold">Founding Tester</span> and get lifetime full access for free.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <Button asChild variant="outline" className="w-full gap-2">
            <Link to="/apply">
              <Sparkles className="h-4 w-4" />
              Apply for Founding Tester
            </Link>
          </Button>
          <AlertDialogCancel className="w-full sm:mt-0">Maybe Later</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Full page locked overlay for premium features
interface LockedFeaturePageProps {
  featureName: string;
  featureDescription?: string;
  icon?: React.ReactNode;
}

export function LockedFeaturePage({
  featureName,
  featureDescription,
  icon,
}: LockedFeaturePageProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-6">
        {icon || <Lock className="h-8 w-8 text-muted-foreground" />}
      </div>
      <h2 className="text-2xl font-heading font-bold mb-2">{featureName}</h2>
      <p className="text-muted-foreground max-w-md mb-6">
        {featureDescription || `${featureName} is available on paid plans. Upgrade to unlock this feature.`}
      </p>
      <div className="space-y-3 w-full max-w-xs">
        <div className="text-sm text-muted-foreground flex items-center justify-center gap-2 mb-4">
          <Clock className="h-4 w-4" />
          Paid plans coming soon: $3/mo or $24/yr
        </div>
        <Button asChild className="w-full gap-2">
          <Link to="/apply">
            <Sparkles className="h-4 w-4" />
            Apply for Founding Tester
          </Link>
        </Button>
        <p className="text-xs text-muted-foreground">
          Get lifetime unlimited access for free as a Founding Tester
        </p>
      </div>
    </div>
  );
}
