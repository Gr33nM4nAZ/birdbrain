import { useState, useEffect, useCallback } from 'react';

export function useBrowserNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );

  useEffect(() => {
    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') return 'denied' as NotificationPermission;
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const showNotification = useCallback((title: string, options?: { body?: string; url?: string }) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    // Use service worker registration if available for click handling
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.showNotification(title, {
          body: options?.body || '',
          icon: '/birdbrain-logo.png',
          badge: '/birdbrain-logo.png',
          data: { url: options?.url || '/notifications' },
          tag: 'birdbrain-notification',
        });
      });
    } else {
      // Fallback to basic Notification API
      const notification = new Notification(title, {
        body: options?.body || '',
        icon: '/birdbrain-logo.png',
      });
      notification.onclick = () => {
        window.focus();
        if (options?.url) window.location.href = options.url;
        notification.close();
      };
    }
  }, []);

  return { permission, requestPermission, showNotification };
}
