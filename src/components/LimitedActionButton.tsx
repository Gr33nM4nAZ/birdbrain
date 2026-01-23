import { useState, ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { Button, ButtonProps } from '@/components/ui/button';
import { UpgradeComingSoonDialog } from '@/components/UpgradeComingSoonDialog';
import { useUpgradePricing, FEATURE_KEYS, FeatureKey } from '@/hooks/useUpgradePricing';

interface LimitedActionButtonProps extends Omit<ButtonProps, 'onClick'> {
  /** Whether the user can perform the action (under limit) */
  canPerformAction: boolean;
  /** Handler when action is allowed */
  onClick: () => void;
  /** Label for the normal action button */
  actionLabel: ReactNode;
  /** Label when limit is reached (defaults to "Limit Reached") */
  limitLabel?: ReactNode;
  /** Feature key for dynamic pricing lookup */
  featureKey: FeatureKey;
  /** Override feature name (uses dynamic lookup if not provided) */
  featureName?: string;
  /** Icon for the normal action button */
  actionIcon?: ReactNode;
  /** Icon for the limit reached button (defaults to Lock) */
  limitIcon?: ReactNode;
}

/**
 * A reusable button component that handles the pattern of showing either
 * a normal action button or a "Limit Reached" button that opens the upgrade dialog.
 * 
 * Uses dynamic pricing from the database via useUpgradePricing hook.
 * Use this for any action that's gated by subscription limits.
 */
export function LimitedActionButton({
  canPerformAction,
  onClick,
  actionLabel,
  limitLabel = 'Limit Reached',
  featureKey,
  featureName,
  actionIcon,
  limitIcon,
  variant,
  className,
  ...buttonProps
}: LimitedActionButtonProps) {
  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false);
  const { getPricing, getFeatureName } = useUpgradePricing();

  const pricing = getPricing(featureKey);
  const displayName = featureName || getFeatureName(featureKey);

  if (canPerformAction) {
    return (
      <Button
        onClick={onClick}
        variant={variant}
        className={className}
        {...buttonProps}
      >
        {actionIcon}
        {actionLabel}
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setUpgradeDialogOpen(true)}
        className={className}
        {...buttonProps}
      >
        {limitIcon || <Lock className="h-4 w-4 mr-2" />}
        {limitLabel}
      </Button>
      <UpgradeComingSoonDialog
        open={upgradeDialogOpen}
        onOpenChange={setUpgradeDialogOpen}
        featureName={displayName}
        featureKey={featureKey}
        customPricing={pricing}
      />
    </>
  );
}

// Re-export feature keys for convenience
export { FEATURE_KEYS, type FeatureKey } from '@/hooks/useUpgradePricing';

/**
 * Predefined pricing configurations for different upgrade types.
 * These are fallback values - actual pricing comes from the database.
 * @deprecated Use useUpgradePricing hook instead for dynamic pricing
 */
export const UPGRADE_PRICING = {
  /** Standard plan pricing - $3/mo or $24/yr */
  standard: {
    monthly: '$3/mo',
    yearly: '$24/yr',
  },
  /** Team member pricing - $1/mo per user or $9/yr */
  teamMember: {
    monthly: '$1/mo per user',
    yearly: '$9/yr',
  },
  /** Premium modules (Duties, Incubation) - $5/mo or $48/yr */
  premiumModule: {
    monthly: '$5/mo',
    yearly: '$48/yr',
  },
} as const;

/**
 * Feature names for upgrade dialogs.
 * @deprecated Use useUpgradePricing hook instead for dynamic feature names
 */
export const UPGRADE_FEATURES = {
  birds: 'More Birds',
  breeds: 'More Breeds',
  housing: 'More Housing',
  teamMembers: 'More Team Members',
  duties: 'Duties & Gamification',
  incubation: 'Incubation & Hatching',
  brooders: 'Brooders & Nursery',
  flocks: 'More Flocks',
  nestingBoxes: 'More Nesting Boxes',
  cartons: 'More Cartons',
  sales: 'Sales Tracking',
  expenses: 'Expense Tracking',
} as const;
