import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBrowserNotifications } from '@/hooks/useBrowserNotifications';

const DISMISS_KEY = 'birdbrain-notif-banner-dismissed';
const DISMISS_DAYS = 7;

function isDismissed(): boolean {
  const dismissed = localStorage.getItem(DISMISS_KEY);
  if (!dismissed) return false;
  const dismissedAt = parseInt(dismissed, 10);
  return Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

export function NotificationPermissionBanner() {
  const { permission, requestPermission } = useBrowserNotifications();
  const [hidden, setHidden] = useState(isDismissed());

  if (typeof Notification === 'undefined' || permission !== 'default' || hidden) {
    return null;
  }

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, Date.now().toString());
    setHidden(true);
  };

  const handleEnable = async () => {
    await requestPermission();
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3 mb-4">
      <Bell className="h-5 w-5 text-primary shrink-0" />
      <p className="text-sm text-foreground flex-1">
        Enable notifications to stay updated on your farm activities.
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <Button size="sm" onClick={handleEnable}>
          Enable
        </Button>
        <button
          onClick={handleDismiss}
          className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
