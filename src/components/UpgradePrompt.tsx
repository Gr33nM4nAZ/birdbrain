import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles, Crown, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { UpgradeComingSoonDialog } from '@/components/UpgradeComingSoonDialog';
import { cn } from '@/lib/utils';

interface UpgradePromptProps {
  type: 'limit' | 'feature';
  title?: string;
  description?: string;
  currentCount?: number;
  maxCount?: number;
  featureName?: string;
  className?: string;
  variant?: 'inline' | 'card' | 'overlay';
}

export function UpgradePrompt({
  type,
  title,
  description,
  currentCount,
  maxCount,
  featureName,
  className,
  variant = 'inline'
}: UpgradePromptProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const isLimitReached = type === 'limit' && currentCount !== undefined && maxCount !== undefined;
  const progress = isLimitReached ? (currentCount / maxCount) * 100 : 0;

  const defaultTitle = type === 'limit' 
    ? 'Limit Reached' 
    : `${featureName || 'Feature'} Locked`;

  const defaultDescription = type === 'limit'
    ? `You've used ${currentCount} of ${maxCount} available. Upgrade to add more.`
    : `${featureName || 'This feature'} is not available on your current plan.`;

  if (variant === 'inline') {
    return (
      <>
        <div className={cn(
          "flex items-center gap-3 px-4 py-3 rounded-lg bg-muted/50 border border-dashed border-muted-foreground/30",
          className
        )}>
          <div className="flex-shrink-0">
            {type === 'limit' ? (
              <Sparkles className="h-5 w-5 text-accent" />
            ) : (
              <Lock className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground">
              {title || defaultTitle}
            </p>
            <p className="text-xs text-muted-foreground">
              {description || defaultDescription}
            </p>
            {isLimitReached && (
              <Progress value={progress} className="h-1.5 mt-2" />
            )}
          </div>
          <Button size="sm" variant="outline" className="flex-shrink-0" onClick={() => setDialogOpen(true)}>
            <Crown className="h-3 w-3 mr-1" />
            Upgrade
          </Button>
        </div>
        <UpgradeComingSoonDialog 
          open={dialogOpen} 
          onOpenChange={setDialogOpen} 
          featureName={featureName || 'this feature'} 
        />
      </>
    );
  }

  if (variant === 'card') {
    return (
      <>
        <Card className={cn("border-dashed", className)}>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              {type === 'limit' ? (
                <Sparkles className="h-5 w-5 text-accent" />
              ) : (
                <Lock className="h-5 w-5 text-muted-foreground" />
              )}
              <CardTitle className="text-lg">{title || defaultTitle}</CardTitle>
            </div>
            <CardDescription>
              {description || defaultDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLimitReached && (
              <div className="mb-4">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Used</span>
                  <span>{currentCount} / {maxCount}</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            )}
            <Button className="w-full" onClick={() => setDialogOpen(true)}>
              <Crown className="h-4 w-4 mr-2" />
              View Upgrade Options
            </Button>
          </CardContent>
        </Card>
        <UpgradeComingSoonDialog 
          open={dialogOpen} 
          onOpenChange={setDialogOpen} 
          featureName={featureName || 'this feature'} 
        />
      </>
    );
  }

  // overlay variant - full page overlay for locked features
  return (
    <>
      <div className={cn(
        "absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-10 rounded-lg",
        className
      )}>
        <Card className="max-w-md mx-4 shadow-lg">
          <CardHeader className="text-center pb-3">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
              <Lock className="h-6 w-6 text-muted-foreground" />
            </div>
            <CardTitle>{title || defaultTitle}</CardTitle>
            <CardDescription className="text-base">
              {description || defaultDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-3">
            <div className="text-sm text-muted-foreground flex items-center justify-center gap-2">
              <Clock className="h-4 w-4" />
              Paid plans coming soon: $3/mo or $24/yr
            </div>
            <Button size="lg" asChild className="w-full">
              <Link to="/apply">
                <Sparkles className="h-4 w-4 mr-2" />
                Apply for Founding Tester
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

// Small badge version for buttons/headers
export function UpgradeBadge({ className }: { className?: string }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-accent/20 text-accent",
      className
    )}>
      <Crown className="h-3 w-3" />
      Pro
    </span>
  );
}

// Progress indicator for limits in sidebar/header
export function LimitIndicator({ 
  current, 
  max, 
  label,
  className 
}: { 
  current: number; 
  max: number | null; 
  label: string;
  className?: string;
}) {
  if (max === null) {
    return (
      <div className={cn("text-xs text-muted-foreground", className)}>
        {label}: {current} (unlimited)
      </div>
    );
  }

  const progress = (current / max) * 100;
  const isNearLimit = progress >= 80;
  const isAtLimit = current >= max;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn(
          "font-medium",
          isAtLimit ? "text-destructive" : isNearLimit ? "text-accent" : "text-foreground"
        )}>
          {current} / {max}
        </span>
      </div>
      <Progress 
        value={progress} 
        className={cn(
          "h-1.5",
          isAtLimit && "[&>div]:bg-destructive",
          isNearLimit && !isAtLimit && "[&>div]:bg-accent"
        )} 
      />
    </div>
  );
}
