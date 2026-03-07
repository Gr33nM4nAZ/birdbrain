import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNetworkStatus } from './useNetworkStatus';
import { useToast } from './use-toast';

const DB_NAME = 'birdbrain-offline';
const DB_VERSION = 2;
const STORE_EGGS = 'pending_eggs';
const STORE_CANDLING = 'pending_candling';
const STORE_CHICKS = 'pending_chicks';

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

export interface PendingCandling {
  localId: string;
  batchEggId: string;
  candling_status: string;
  notes?: string;
  createdAt: string;
  syncStatus: 'pending' | 'syncing' | 'synced' | 'failed';
  retryCount: number;
}

export interface PendingChickGroup {
  localId: string;
  brooderId: string;
  brooder: { name: string; capacity_chicks: number };
  farmId: string;
  userId: string;
  farmBreedId: string;
  incubationBatchId: string | null;
  chicks: { sex: string }[];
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
      
      if (!db.objectStoreNames.contains(STORE_EGGS)) {
        const store = db.createObjectStore(STORE_EGGS, { keyPath: 'localId' });
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CANDLING)) {
        const store = db.createObjectStore(STORE_CANDLING, { keyPath: 'localId' });
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CHICKS)) {
        const store = db.createObjectStore(STORE_CHICKS, { keyPath: 'localId' });
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
      }
    };
  });
}

// Generic helpers
async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}

async function putItems<T>(storeName: string, items: T[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    items.forEach(item => store.put(item));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteItems(storeName: string, ids: string[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    ids.forEach(id => store.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.clear();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve();
  });
}

async function markFailed(storeName: string, localId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const getReq = store.get(localId);
    getReq.onsuccess = () => {
      const item = getReq.result;
      if (item) {
        item.syncStatus = 'failed';
        item.retryCount = (item.retryCount || 0) + 1;
        store.put(item);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Count pending across all stores
async function getTotalPendingCount(): Promise<number> {
  const [eggs, candling, chicks] = await Promise.all([
    getAllFromStore<PendingEgg>(STORE_EGGS),
    getAllFromStore<PendingCandling>(STORE_CANDLING),
    getAllFromStore<PendingChickGroup>(STORE_CHICKS),
  ]);
  const isPending = (item: { syncStatus: string }) => item.syncStatus === 'pending' || item.syncStatus === 'failed';
  return eggs.filter(isPending).length + candling.filter(isPending).length + chicks.filter(isPending).length;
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

  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await getTotalPendingCount();
      setSyncState(prev => ({ ...prev, pendingCount: count }));
    } catch (error) {
      console.error('[OfflineSync] Error getting pending count:', error);
    }
  }, []);

  // ── Egg storage (existing) ──
  const storeOfflineEggs = useCallback(async (eggsData: PendingEgg['data'][]): Promise<void> => {
    const pendingEggs: PendingEgg[] = eggsData.map((data, index) => ({
      localId: `${Date.now()}-egg-${index}-${Math.random().toString(36).substr(2, 9)}`,
      data,
      createdAt: new Date().toISOString(),
      syncStatus: 'pending' as const,
      retryCount: 0,
    }));
    await putItems(STORE_EGGS, pendingEggs);
    await refreshPendingCount();
    console.log('[OfflineSync] Stored', pendingEggs.length, 'eggs offline');
  }, [refreshPendingCount]);

  // ── Candling storage (new) ──
  const storeOfflineCandling = useCallback(async (
    changes: Record<string, { candling_status?: string; notes?: string }>
  ): Promise<void> => {
    const items: PendingCandling[] = Object.entries(changes).map(([batchEggId, update]) => ({
      localId: `${Date.now()}-candling-${batchEggId}-${Math.random().toString(36).substr(2, 5)}`,
      batchEggId,
      candling_status: update.candling_status || '',
      notes: update.notes,
      createdAt: new Date().toISOString(),
      syncStatus: 'pending' as const,
      retryCount: 0,
    }));
    await putItems(STORE_CANDLING, items);
    await refreshPendingCount();
    console.log('[OfflineSync] Stored', items.length, 'candling updates offline');
  }, [refreshPendingCount]);

  // ── Chick group storage (new) ──
  const storeOfflineChicks = useCallback(async (groups: PendingChickGroup[]): Promise<void> => {
    await putItems(STORE_CHICKS, groups);
    await refreshPendingCount();
    console.log('[OfflineSync] Stored', groups.length, 'chick groups offline');
  }, [refreshPendingCount]);

  // ── Sync all stores ──
  const syncAll = useCallback(async (): Promise<{ synced: number; failed: number }> => {
    if (isSyncingRef.current) return { synced: 0, failed: 0 };
    const online = await checkConnection();
    if (!online) return { synced: 0, failed: 0 };

    isSyncingRef.current = true;
    setSyncState(prev => ({ ...prev, isSyncing: true }));

    let totalSynced = 0;
    let totalFailed = 0;

    try {
      // 1. Sync eggs
      const pendingEggs = (await getAllFromStore<PendingEgg>(STORE_EGGS))
        .filter(e => e.syncStatus === 'pending' || e.syncStatus === 'failed');
      if (pendingEggs.length > 0) {
        const { error } = await supabase.from('eggs').insert(pendingEggs.map(e => e.data));
        if (error) {
          for (const egg of pendingEggs) await markFailed(STORE_EGGS, egg.localId);
          totalFailed += pendingEggs.length;
        } else {
          await deleteItems(STORE_EGGS, pendingEggs.map(e => e.localId));
          totalSynced += pendingEggs.length;
        }
      }

      // 2. Sync candling updates
      const pendingCandling = (await getAllFromStore<PendingCandling>(STORE_CANDLING))
        .filter(c => c.syncStatus === 'pending' || c.syncStatus === 'failed');
      for (const item of pendingCandling) {
        const update: Record<string, string> = {};
        if (item.candling_status) update.candling_status = item.candling_status;
        if (item.notes !== undefined) update.notes = item.notes || '';
        const { error } = await supabase
          .from('incubation_batch_eggs')
          .update(update)
          .eq('id', item.batchEggId);
        if (error) {
          await markFailed(STORE_CANDLING, item.localId);
          totalFailed++;
        } else {
          await deleteItems(STORE_CANDLING, [item.localId]);
          totalSynced++;
        }
      }

      // 3. Sync chick groups
      const pendingChicks = (await getAllFromStore<PendingChickGroup>(STORE_CHICKS))
        .filter(c => c.syncStatus === 'pending' || c.syncStatus === 'failed');
      for (const group of pendingChicks) {
        try {
          const { data: batch, error: batchErr } = await supabase
            .from('brooder_batches')
            .insert({
              brooder_id: group.brooderId,
              farm_id: group.farmId,
              created_by_user_id: group.userId,
              start_date: group.createdAt.split('T')[0],
              total_chicks_in: group.chicks.length,
              status: 'active',
              incubation_batch_id: group.incubationBatchId,
            })
            .select()
            .single();
          if (batchErr) throw batchErr;

          const chickRecords = group.chicks.map(c => ({
            brooder_batch_id: batch.id,
            farm_id: group.farmId,
            farm_breed_id: group.farmBreedId,
            hatch_date: group.createdAt.split('T')[0],
            sex: c.sex,
            status: 'healthy',
          }));
          const { error: chickErr } = await supabase.from('brooder_chicks').insert(chickRecords);
          if (chickErr) throw chickErr;

          await supabase.from('brooders').update({ is_occupied: true }).eq('id', group.brooderId);
          await deleteItems(STORE_CHICKS, [group.localId]);
          totalSynced++;
        } catch {
          await markFailed(STORE_CHICKS, group.localId);
          totalFailed++;
        }
      }

      await refreshPendingCount();
      setSyncState(prev => ({ ...prev, lastSyncAt: new Date().toISOString() }));
      return { synced: totalSynced, failed: totalFailed };
    } catch (error) {
      console.error('[OfflineSync] Sync error:', error);
      return { synced: totalSynced, failed: totalFailed };
    } finally {
      isSyncingRef.current = false;
      setSyncState(prev => ({ ...prev, isSyncing: false }));
    }
  }, [checkConnection, refreshPendingCount]);

  const clearPending = useCallback(async () => {
    await Promise.all([clearStore(STORE_EGGS), clearStore(STORE_CANDLING), clearStore(STORE_CHICKS)]);
    await refreshPendingCount();
  }, [refreshPendingCount]);

  // Update online status
  useEffect(() => {
    setSyncState(prev => ({ ...prev, isOnline }));
  }, [isOnline]);

  // Auto-sync on reconnect
  useEffect(() => {
    if (isOnline && syncState.pendingCount > 0 && !syncState.isSyncing) {
      console.log('[OfflineSync] Online detected, triggering sync');
      syncAll().then(({ synced, failed }) => {
        if (synced > 0) {
          toast({ title: '☁️ Synced to cloud', description: `${synced} item${synced > 1 ? 's' : ''} uploaded successfully` });
        }
        if (failed > 0) {
          toast({ variant: 'destructive', title: 'Sync failed', description: `${failed} item${failed > 1 ? 's' : ''} failed to sync` });
        }
      });
    }
  }, [isOnline, syncState.pendingCount, syncState.isSyncing, syncAll, toast]);

  // Load pending count on mount
  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  // Listen for service worker sync messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_COMPLETE') {
        refreshPendingCount();
        toast({ title: '☁️ Background sync complete', description: `${event.data.synced || 0} items synced` });
      }
    };
    navigator.serviceWorker?.addEventListener('message', handleMessage);
    return () => { navigator.serviceWorker?.removeEventListener('message', handleMessage); };
  }, [refreshPendingCount, toast]);

  return {
    isOnline: syncState.isOnline,
    pendingCount: syncState.pendingCount,
    isSyncing: syncState.isSyncing,
    lastSyncAt: syncState.lastSyncAt,
    storeOfflineEggs,
    storeOfflineCandling,
    storeOfflineChicks,
    syncPendingEggs: syncAll,
    syncAll,
    clearPending,
    refreshPendingCount,
  };
}
