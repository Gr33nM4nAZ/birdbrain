import { useState, useEffect, useCallback } from 'react';

interface NetworkStatus {
  isOnline: boolean;
  lastChecked: Date | null;
}

export function useNetworkStatus() {
  const [status, setStatus] = useState<NetworkStatus>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    lastChecked: null,
  });

  // Handle browser online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setStatus({ isOnline: true, lastChecked: new Date() });
    };
    
    const handleOffline = () => {
      setStatus({ isOnline: false, lastChecked: new Date() });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Manual check function - can be called to verify connectivity
  const checkConnection = useCallback(async (): Promise<boolean> => {
    try {
      // Try to fetch a small resource to verify actual connectivity
      // Using the favicon since it's always available
      const response = await fetch('/favicon.ico', { 
        method: 'HEAD',
        cache: 'no-cache',
      });
      const isOnline = response.ok;
      setStatus({ isOnline, lastChecked: new Date() });
      return isOnline;
    } catch {
      setStatus({ isOnline: false, lastChecked: new Date() });
      return false;
    }
  }, []);

  return {
    isOnline: status.isOnline,
    lastChecked: status.lastChecked,
    checkConnection,
  };
}
