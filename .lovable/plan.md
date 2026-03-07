

## Offline Mode for Hatching and Candling

### The Problem
The incubators are in a metal barn with no Wi-Fi. Currently, candling logs and hatch check (chick staging) require a live connection -- if you're offline, saves fail silently or error out.

### Solution Overview
Generalize the existing IndexedDB offline sync system (currently eggs-only) to also queue **candling updates** and **hatch check chick records**. The same auto-sync-on-reconnect pattern applies: work offline in the barn, walk back to the house, data syncs automatically.

### What Changes

**1. Generalize `useOfflineSync` into a multi-store system**
- Bump IndexedDB version from 1 to 2
- Add two new object stores: `pending_candling` and `pending_chicks`
- `pending_candling` stores `{ batchEggId, candling_status, notes }` updates
- `pending_chicks` stores `{ brooderId, farmId, farmBreedId, chicks[], incubationBatchId }` records
- Add `storeOfflineCandling()` and `storeOfflineChicks()` export functions
- Extend `syncAll()` to process all three stores in sequence
- Pending count becomes a sum across all stores
- Update the OfflineIndicator tooltip to say "items" instead of "eggs"

**2. Update `CandlingDialog` for offline save**
- Before opening the dialog, cache the egg list from the last successful fetch into IndexedDB (so the list renders even offline)
- On `handleSave`: check `isOnline` -- if offline, call `storeOfflineCandling(changes)` instead of hitting the database directly
- Show a toast: "Candling saved offline -- will sync when back online"
- The dialog still closes normally so you can keep working

**3. Update `HatchCheckMode` for offline save**
- On `confirmAndSave`: check `isOnline` -- if offline, call `storeOfflineChicks(stagedGroups)` instead of inserting to database
- Show a toast: "Chicks saved offline -- will sync when back online"
- Confetti still fires, duty still completes locally

**4. Sync logic for each type**
- **Candling sync**: For each pending candling entry, `UPDATE incubation_batch_eggs SET candling_status, notes WHERE id = eggId`
- **Chicks sync**: For each pending chick group, `INSERT INTO brooder_batches` then `INSERT INTO brooder_chicks` (same logic as the current online save, just deferred)

**5. Show offline status in both UIs**
- Add the existing `OfflineIndicator` component (compact mode) to the CandlingDialog header and HatchCheckMode header
- When offline, voice commands are disabled in HatchCheckMode (same pattern as egg collection)

### How It Works in Practice
```text
In the barn (no Wi-Fi):
  Open Candling Dialog → sees cached egg list
  Mark eggs viable/infertile → Save → stored in IndexedDB
  Open Hatch Check → stage chicks manually → Save → stored in IndexedDB
  Toast: "Saved offline (2 items pending)"

Walk back to the house (Wi-Fi):
  Auto-sync fires → candling updates + chick records pushed to cloud
  Toast: "Synced to cloud: 15 candling updates, 8 chicks"
```

### No Database Changes
All tables already exist (`incubation_batch_eggs`, `brooder_batches`, `brooder_chicks`). This is purely frontend IndexedDB + sync logic.

### Files to Create/Edit
- **Edit**: `src/hooks/useOfflineSync.tsx` -- add new stores and sync functions
- **Edit**: `src/components/hatchery/CandlingDialog.tsx` -- offline-aware save + cached egg list
- **Edit**: `src/components/duties/HatchCheckMode.tsx` -- offline-aware save
- **Edit**: `src/components/OfflineIndicator.tsx` -- generic "items" label instead of "eggs"

