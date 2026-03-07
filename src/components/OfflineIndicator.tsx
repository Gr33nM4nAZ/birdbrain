import React from 'react';
import { Wifi, WifiOff, Cloud, CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface OfflineIndicatorProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  onSync?: () => void;
  className?: string;
  compact?: boolean;
}

export function OfflineIndicator({ 
  isOnline, 
  pendingCount, 
  isSyncing, 
  onSync,
  className,
  compact = false,
}: OfflineIndicatorProps) {
  // Don't show anything if online and no pending items
  if (isOnline && pendingCount === 0 && !isSyncing) {
    return null;
  }

  if (compact) {
    // Compact mode - just a badge/icon
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className={cn("flex items-center gap-1", className)}>
              {!isOnline && (
                <Badge variant="secondary" className="bg-amber-500/20 text-amber-600 border-amber-500/30">
                  <WifiOff className="h-3 w-3 mr-1" />
                  Offline
                </Badge>
              )}
              {pendingCount > 0 && (
                <Badge 
                  variant="secondary" 
                  className={cn(
                    "cursor-pointer transition-colors",
                    isSyncing 
                      ? "bg-blue-500/20 text-blue-600 border-blue-500/30" 
                      : "bg-amber-500/20 text-amber-600 border-amber-500/30 hover:bg-amber-500/30"
                  )}
                  onClick={onSync}
                >
                  {isSyncing ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <CloudOff className="h-3 w-3 mr-1" />
                  )}
                  {pendingCount}
                </Badge>
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent>
            {!isOnline && <p>You're offline - data will sync when back online</p>}
            {pendingCount > 0 && (
              <p>
                {pendingCount} item{pendingCount > 1 ? 's' : ''} waiting to sync
                {onSync && !isSyncing && <span className="block text-xs text-muted-foreground">Click to sync now</span>}
              </p>
            )}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Full mode - banner style
  return (
    <div 
      className={cn(
        "flex items-center justify-between px-4 py-2 rounded-lg",
        !isOnline 
          ? "bg-amber-500/20 border border-amber-500/30" 
          : "bg-blue-500/10 border border-blue-500/20",
        className
      )}
    >
      <div className="flex items-center gap-2">
        {!isOnline ? (
          <>
            <WifiOff className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-700 dark:text-amber-500">
              Offline Mode
            </span>
          </>
        ) : (
          <>
            <Wifi className="h-4 w-4 text-green-600" />
            <span className="text-sm font-medium text-muted-foreground">
              Online
            </span>
          </>
        )}
        
        {pendingCount > 0 && (
          <Badge variant="secondary" className="ml-2">
            {isSyncing ? (
              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
            ) : (
              <CloudOff className="h-3 w-3 mr-1" />
            )}
            {pendingCount} pending
          </Badge>
        )}
      </div>
      
      {pendingCount > 0 && isOnline && !isSyncing && onSync && (
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={onSync}
          className="h-7 text-xs"
        >
          <RefreshCw className="h-3 w-3 mr-1" />
          Sync Now
        </Button>
      )}
      
      {isSyncing && (
        <span className="text-xs text-muted-foreground">Syncing...</span>
      )}
    </div>
  );
}
