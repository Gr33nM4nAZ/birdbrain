import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNetworkStatus } from './useNetworkStatus';
import { useToast } from './use-toast';

const DB_NAME = 'birdbrain-offline';
const DB_VERSION = 1;
const STORE_NAME = 'pending_eggs';

export interface PendingEgg {
  localId: string;
  data: {
    farm_id: string;
    nesting_box_id: string | null;
    carton_id: string;
    shell_color: string;
    egg_size: string;
    weight_g: number | null;
    laid_date: string;
    status: string;
    bird_id: string | null;
    is_for_incubation: boolean;
    guessed_farm_breed_id: string | null;
    guessed_bird_id: string | null;
    carton_slot_number: number;
    collection_log_id: string | null;
  };
  createdAt: string;
  syncStatus: 'pending' | 'syncing' | 'synced' | 'failed';
  retryCount: number;
}

export interface SyncState {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncAt: string | null;
}

// Open IndexedDB connection
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      // Create pending_eggs store if it doesn't exist
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'localId' });
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

// Get all pending eggs from IndexedDB
async function getPendingEggs(): Promise<PendingEgg[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// Store eggs in IndexedDB
async function storeEggs(eggs: PendingEgg[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    eggs.forEach(egg => store.put(egg));
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

// Update egg status in IndexedDB
async function updateEggStatus(localId: string, status: PendingEgg['syncStatus']): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const getRequest = store.get(localId);
    
    getRequest.onsuccess = () => {
      const egg = getRequest.result;
      if (egg) {
        egg.syncStatus = status;
        if (status === 'failed') {
          egg.retryCount = (egg.retryCount || 0) + 1;
        }
        store.put(egg);
      }
    };
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

// Delete synced eggs from IndexedDB
async function deleteSyncedEggs(localIds: string[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    localIds.forEach(id => store.delete(id));
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

// Clear all eggs from IndexedDB
async function clearAllEggs(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export function useOfflineSync() {
  const { isOnline, checkConnection } = useNetworkStatus();
  const { toast } = useToast();
  
  const [syncState, setSyncState] = useState<SyncState>({
    isOnline: true,
    pendingCount: 0,
    isSyncing: false,
    lastSyncAt: null,
  });
  
  const isSyncingRef = useRef(false);

  // Refresh pending count from IndexedDB
  const refreshPendingCount = useCallback(async () => {
    try {
      const pending = await getPendingEggs();
      const pendingCount = pending.filter(e => e.syncStatus === 'pending' || e.syncStatus === 'failed').length;
      setSyncState(prev => ({ ...prev, pendingCount }));
    } catch (error) {
      console.error('[OfflineSync] Error getting pending count:', error);
    }
  }, []);

  // Store eggs offline
  const storeOfflineEggs = useCallback(async (eggsData: PendingEgg['data'][]): Promise<void> => {
    const pendingEggs: PendingEgg[] = eggsData.map((data, index) => ({
      localId: `${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
      data,
      createdAt: new Date().toISOString(),
      syncStatus: 'pending' as const,
      retryCount: 0,
    }));
    
    await storeEggs(pendingEggs);
    await refreshPendingCount();
    
    console.log('[OfflineSync] Stored', pendingEggs.length, 'eggs offline');
  }, [refreshPendingCount]);

  // Sync pending eggs to cloud
  const syncPendingEggs = useCallback(async (): Promise<{ synced: number; failed: number }> => {
    // Prevent concurrent syncs
    if (isSyncingRef.current) {
      console.log('[OfflineSync] Sync already in progress');
      return { synced: 0, failed: 0 };
    }
    
    // Check if actually online
    const online = await checkConnection();
    if (!online) {
      console.log('[OfflineSync] Cannot sync - offline');
      return { synced: 0, failed: 0 };
    }
    
    isSyncingRef.current = true;
    setSyncState(prev => ({ ...prev, isSyncing: true }));
    
    let syncedCount = 0;
    let failedCount = 0;
    
    try {
      const pendingEggs = await getPendingEggs();
      const toSync = pendingEggs.filter(e => e.syncStatus === 'pending' || e.syncStatus === 'failed');
      
      if (toSync.length === 0) {
        console.log('[OfflineSync] No eggs to sync');
        return { synced: 0, failed: 0 };
      }
      
      console.log('[OfflineSync] Syncing', toSync.length, 'eggs');
      
      // Batch insert for efficiency
      const eggsToInsert = toSync.map(egg => egg.data);
      const { data, error } = await supabase
        .from('eggs')
        .insert(eggsToInsert)
        .select();
      
      if (error) {
        console.error('[OfflineSync] Batch sync failed:', error);
        // Mark all as failed
        for (const egg of toSync) {
          await updateEggStatus(egg.localId, 'failed');
        }
        failedCount = toSync.length;
      } else {
        // Success - delete synced eggs
        const syncedIds = toSync.map(e => e.localId);
        await deleteSyncedEggs(syncedIds);
        syncedCount = toSync.length;
        console.log('[OfflineSync] Successfully synced', syncedCount, 'eggs');
      }
      
      await refreshPendingCount();
      
      setSyncState(prev => ({ 
        ...prev, 
        lastSyncAt: new Date().toISOString(),
      }));
      
      return { synced: syncedCount, failed: failedCount };
      
    } catch (error) {
      console.error('[OfflineSync] Sync error:', error);
      return { synced: 0, failed: 0 };
    } finally {
      isSyncingRef.current = false;
      setSyncState(prev => ({ ...prev, isSyncing: false }));
    }
  }, [checkConnection, refreshPendingCount]);

  // Clear all pending eggs (for debugging/reset)
  const clearPending = useCallback(async () => {
    await clearAllEggs();
    await refreshPendingCount();
  }, [refreshPendingCount]);

  // Update online status in state
  useEffect(() => {
    setSyncState(prev => ({ ...prev, isOnline }));
  }, [isOnline]);

  // Auto-sync when coming back online
  useEffect(() => {
    if (isOnline && syncState.pendingCount > 0 && !syncState.isSyncing) {
      console.log('[OfflineSync] Online detected, triggering sync');
      syncPendingEggs().then(({ synced, failed }) => {
        if (synced > 0) {
          toast({
            title: '☁️ Synced to cloud',
            description: `${synced} egg${synced > 1 ? 's' : ''} uploaded successfully`,
          });
        }
        if (failed > 0) {
          toast({
            variant: 'destructive',
            title: 'Sync failed',
            description: `${failed} egg${failed > 1 ? 's' : ''} failed to sync`,
          });
        }
      });
    }
  }, [isOnline, syncState.pendingCount, syncState.isSyncing, syncPendingEggs, toast]);

  // Load pending count on mount
  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  // Listen for service worker sync messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_COMPLETE') {
        refreshPendingCount();
        toast({
          title: '☁️ Background sync complete',
          description: `${event.data.synced || 0} eggs synced`,
        });
      }
    };
    
    navigator.serviceWorker?.addEventListener('message', handleMessage);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', handleMessage);
    };
  }, [refreshPendingCount, toast]);

  return {
    isOnline: syncState.isOnline,
    pendingCount: syncState.pendingCount,
    isSyncing: syncState.isSyncing,
    lastSyncAt: syncState.lastSyncAt,
    storeOfflineEggs,
    syncPendingEggs,
    clearPending,
    refreshPendingCount,
  };
}
