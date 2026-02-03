

# Plan: Offline-First Egg Collection with Background Sync

## Overview

Implement an offline-first architecture that allows farmers to collect eggs without internet connectivity, storing data locally in IndexedDB and automatically syncing to the cloud when back online.

## Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                    User Collects Eggs                           │
└─────────────────────┬───────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│              Check Network Status                               │
│         navigator.onLine + ping test                            │
└─────────────────────┬───────────────────────────────────────────┘
                      │
          ┌───────────┴───────────┐
          │                       │
    Online│                       │Offline
          ▼                       ▼
┌─────────────────────┐  ┌─────────────────────────────────────────┐
│   Save to Cloud     │  │   Save to IndexedDB                     │
│   (Supabase)        │  │   + Mark as "pending_sync"              │
│   + Local Cache     │  │   + Queue for background sync           │
└─────────────────────┘  └─────────────────────────────────────────┘
                                  │
                                  │ When online again
                                  ▼
                         ┌─────────────────────────────────────────┐
                         │   Background Sync                       │
                         │   Service Worker syncs pending eggs     │
                         │   to Supabase, marks as "synced"        │
                         └─────────────────────────────────────────┘
```

## Technical Implementation

### 1. Create Offline Storage Hook

Create a new hook `useOfflineSync` that manages IndexedDB storage and sync queue:

**File: `src/hooks/useOfflineSync.tsx`**

Key features:
- Uses IndexedDB for structured offline storage (via `idb` library or native API)
- Maintains a sync queue with pending operations
- Listens to `online`/`offline` events
- Provides sync status and pending count

```typescript
interface PendingEgg {
  localId: string;           // Local UUID
  data: EggInsertPayload;    // Full egg data
  createdAt: string;         // When staged offline
  syncStatus: 'pending' | 'syncing' | 'synced' | 'failed';
  retryCount: number;
}

interface SyncState {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncAt: string | null;
}
```

### 2. Update PWA Service Worker for Background Sync

**File: `vite.config.ts`** - Add Background Sync registration

Workbox configuration additions:
- Register for `background-sync` with tag `egg-sync`
- Cache Supabase API requests when offline
- Queue failed POST requests for retry

```typescript
VitePWA({
  // ... existing config
  workbox: {
    // ... existing patterns
    runtimeCaching: [
      // ... existing font caching
      {
        // Cache eggs endpoint for offline reads
        urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/eggs.*/i,
        handler: 'NetworkFirst',
        options: {
          cacheName: 'supabase-eggs-cache',
          expiration: {
            maxEntries: 100,
            maxAgeSeconds: 60 * 60 * 24, // 1 day
          },
          backgroundSync: {
            name: 'egg-sync-queue',
            options: {
              maxRetentionTime: 24 * 60 // Retry for 24 hours
            }
          }
        },
      },
    ],
  },
})
```

### 3. Create Custom Service Worker Extension

**File: `public/sw-custom.js`** - Custom sync logic

```javascript
// Listen for background sync events
self.addEventListener('sync', (event) => {
  if (event.tag === 'egg-sync') {
    event.waitUntil(syncPendingEggs());
  }
});

// Listen for messages from main thread
self.addEventListener('message', (event) => {
  if (event.data.type === 'SYNC_EGGS') {
    syncPendingEggs();
  }
});
```

### 4. Update EggCollectionMode for Offline-First

**File: `src/components/duties/EggCollectionMode.tsx`**

Changes:
1. Add network status indicator in header
2. Modify `confirmAndSaveEggs()` to:
   - Check `navigator.onLine`
   - If online: save to cloud (existing behavior)
   - If offline: save to IndexedDB + queue for sync
3. Show pending sync badge with count
4. Auto-trigger sync when connection restored

```typescript
// In confirmAndSaveEggs:
if (isOnline) {
  // Existing Supabase insert logic
  await supabase.from('eggs').insert(eggsToInsert);
} else {
  // Offline: Store locally
  await storeOfflineEggs(eggsToInsert);
  toast({ 
    title: '📴 Saved offline', 
    description: 'Will sync when back online' 
  });
}
```

### 5. Create Offline Indicator Component

**File: `src/components/OfflineIndicator.tsx`**

Visual indicator showing:
- Current connection status (online/offline badge)
- Number of pending syncs
- Last sync timestamp
- Manual "Sync Now" button

### 6. Network Status Detection

Create a hook for reliable network detection:

**File: `src/hooks/useNetworkStatus.tsx`**

```typescript
export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isReallyOnline, setIsReallyOnline] = useState(true);
  
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Periodic ping to verify actual connectivity
    const checkConnection = async () => {
      try {
        await fetch('/api/ping', { method: 'HEAD' });
        setIsReallyOnline(true);
      } catch {
        setIsReallyOnline(false);
      }
    };
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  
  return { isOnline: isOnline && isReallyOnline };
}
```

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `src/hooks/useOfflineSync.tsx` | Create | IndexedDB storage + sync queue management |
| `src/hooks/useNetworkStatus.tsx` | Create | Reliable online/offline detection |
| `src/components/OfflineIndicator.tsx` | Create | Visual status indicator |
| `src/components/duties/EggCollectionMode.tsx` | Modify | Integrate offline-first save logic |
| `vite.config.ts` | Modify | Add background sync to workbox config |
| `public/sw-custom.js` | Create | Custom service worker sync handlers |

## Data Flow

### Offline Save:
1. User taps egg color → staged locally
2. User confirms → check network
3. If offline → save to IndexedDB with `status: 'pending_sync'`
4. Show toast: "Saved offline - will sync when online"
5. Update pending count badge

### Auto-Sync on Reconnect:
1. `online` event fires OR app detects connection
2. Trigger sync: read all `pending_sync` eggs from IndexedDB
3. Batch insert to Supabase
4. On success: update IndexedDB status to `synced`
5. On failure: increment retry count, keep in queue
6. Show toast: "Synced X eggs to cloud"

### Manual Sync:
1. User taps "Sync Now" button
2. Same flow as auto-sync
3. Show loading state during sync

## Edge Cases Handled

1. **Partial sync failure**: Individual eggs marked as failed, others continue
2. **Duplicate prevention**: Use local UUID as conflict resolution
3. **Conflict resolution**: Server timestamp wins for updates
4. **Stale offline data**: Show warning if offline > 24 hours
5. **Storage quota**: Clean up synced eggs after 7 days

## User Experience

### Visual Indicators

**Online State:**
- No special indicator (default)
- Green dot in header (optional)

**Offline State:**
- Yellow banner: "📴 Offline Mode - eggs saved locally"
- Badge on save button showing pending count: `Save (3 pending)`

**Syncing State:**
- Loading spinner in indicator
- Toast: "Syncing eggs..."

**Sync Complete:**
- Success toast: "All eggs synced!"
- Badge clears

## Dependencies

No new npm packages required - uses native browser APIs:
- **IndexedDB**: Native browser API for structured storage
- **Background Sync API**: Part of Service Worker spec
- **Navigator.onLine**: Native network status

## Result

After implementation:
1. Farmers can collect eggs in barns with no cell signal
2. Data saves instantly to device
3. Automatic cloud sync when back in range
4. Visual feedback on sync status
5. No data loss from connectivity issues

