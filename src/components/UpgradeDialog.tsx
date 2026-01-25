import { Link } from 'react-router-dom';
import { Lock, Sparkles, Clock } from 'lucide-react';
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

interface UpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  featureName: string;
  pricing?: {
    monthly?: string;
    yearly?: string;
  };
}

export function UpgradeDialog({
  open,
  onOpenChange,
  featureName,
  pricing,
}: UpgradeDialogProps) {
  const monthlyPrice = pricing?.monthly || '$3/mo';
  const yearlyPrice = pricing?.yearly || '$24/yr';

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
              {/* Paid Plans Info */}
              <p className="text-sm">
                Paid plans starting at{' '}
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
          <Button asChild className="w-full gap-2">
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
