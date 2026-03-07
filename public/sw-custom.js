// BirdBrain Custom Service Worker Extension
// Handles background sync for offline egg collection

const DB_NAME = 'birdbrain-offline';
const DB_VERSION = 1;
const STORE_NAME = 'pending_eggs';

// Open IndexedDB
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// Get all pending eggs
async function getPendingEggs() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// Delete synced eggs
async function deleteSyncedEggs(localIds) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    localIds.forEach(id => store.delete(id));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

// Sync pending eggs to Supabase
async function syncPendingEggs() {
  console.log('[SW] Starting background sync...');
  
  try {
    const pendingEggs = await getPendingEggs();
    const toSync = pendingEggs.filter(e => e.syncStatus === 'pending' || e.syncStatus === 'failed');
    
    if (toSync.length === 0) {
      console.log('[SW] No eggs to sync');
      return { synced: 0 };
    }
    
    console.log('[SW] Syncing', toSync.length, 'eggs');
    
    // Get Supabase URL and key from env (injected at build time)
    const supabaseUrl = self.__SUPABASE_URL__;
    const supabaseKey = self.__SUPABASE_KEY__;
    
    if (!supabaseUrl || !supabaseKey) {
      console.error('[SW] Missing Supabase config');
      return { synced: 0, error: 'Missing config' };
    }
    
    const eggsToInsert = toSync.map(egg => egg.data);
    
    const response = await fetch(`${supabaseUrl}/rest/v1/eggs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(eggsToInsert),
    });
    
    if (response.ok) {
      const syncedIds = toSync.map(e => e.localId);
      await deleteSyncedEggs(syncedIds);
      console.log('[SW] Successfully synced', toSync.length, 'eggs');
      
      // Notify clients
      const clients = await self.clients.matchAll();
      clients.forEach(client => {
        client.postMessage({
          type: 'SYNC_COMPLETE',
          synced: toSync.length,
        });
      });
      
      return { synced: toSync.length };
    } else {
      console.error('[SW] Sync failed:', response.status);
      return { synced: 0, error: response.statusText };
    }
    
  } catch (error) {
    console.error('[SW] Sync error:', error);
    return { synced: 0, error: error.message };
  }
}

// Listen for background sync events
self.addEventListener('sync', (event) => {
  console.log('[SW] Sync event:', event.tag);
  
  if (event.tag === 'egg-sync') {
    event.waitUntil(syncPendingEggs());
  }
});

// Listen for messages from main thread
self.addEventListener('message', (event) => {
  console.log('[SW] Message received:', event.data);
  
  if (event.data?.type === 'SYNC_EGGS') {
    syncPendingEggs().then(result => {
      event.source?.postMessage({
        type: 'SYNC_RESULT',
        ...result,
      });
    });
  }
  
  // Store Supabase config passed from main thread
  if (event.data?.type === 'INIT_CONFIG') {
    self.__SUPABASE_URL__ = event.data.supabaseUrl;
    self.__SUPABASE_KEY__ = event.data.supabaseKey;
    console.log('[SW] Config initialized');
  }
});

// Periodic sync (if supported)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'egg-sync-periodic') {
    event.waitUntil(syncPendingEggs());
  }
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing tab if available
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      // Otherwise open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});

console.log('[SW] BirdBrain custom service worker loaded');
