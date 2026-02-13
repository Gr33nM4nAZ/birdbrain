
# Fix Voice Readback, Wrong Carton, and Missing Carton Issues

## Issues Found

### 1. TTS Readback Never Fires
**Root cause**: The `CONFIRM_PATTERNS` in `useEggVoiceCommands.tsx` check happens BEFORE egg color parsing. When the user says "done" (even with staged eggs), it returns `{ action: 'confirm' }` immediately. However, the confirm handler in `EggCollectionMode.tsx` requires `stagedEggsRef.current.length > 0`. The real problem is that "done" is matched by `CONFIRM_PATTERNS` which includes phonetic variants like "john", "don", "dawn" -- these may intercept the word before the user's actual "done" intent reaches the readback path. More critically, the confirm flow checks `pendingConfirmationRef.current` -- if it's `false`, it calls `triggerReadbackConfirmationRef.current?.()`. But **the ref might be stale or null** at the time of the debounced callback (1.5s delay), since the ref is only assigned via `useEffect` which may not have run yet on first trigger.

Additionally, the `triggerReadbackConfirmation` function is a `useCallback` that depends on `buildReadbackText`, but `buildReadbackText` reads from `stagedEggsRef.current` -- this should work. The likely failure is that the edge function call silently fails or the `triggerReadbackConfirmationRef` is null.

**Fix**:
- Add "next" and "copy" to `CONFIRM_PATTERNS` as additional trigger words
- Add error logging/toast in `triggerReadbackConfirmation` so failures are visible
- Add a fallback: if TTS fails (network error, API key issue), still set `pendingConfirmation = true` and show a toast with the readback text instead
- Add console logging to trace the confirm flow for debugging

### 2. Eggs Going Into Wrong Carton
**Root cause**: There are TWO cartons named `CRT-001` in the database -- one with status `open` (id: `5ad8bd4f`) and one with status `full` (id: `deab9df0`). The voice command "carton 1" matches against `carton_number` using `.includes()`, and the first match wins. Since the EggCollectionMode query filters `status = 'open'`, it should only see the open one. But the Cartons page shows both, and the MoveEggsDialog filters only `status !== 'closed'` -- so the `full` CRT-001 also appears, and moving to it could fail or cause confusion.

**Fix**:
- In `MoveEggsDialog`, also filter out `full` cartons (or cartons with no space), which is already handled by the `hasSpace` check but the duplicate name is confusing
- More importantly: rename the duplicate carton in the database -- the `full` CRT-001 should be left as-is but the voice matching in `processLocalCommands` should match against the filtered `cartons` array (which only has `open` status), so this should already be correct for egg collection
- Add a uniqueness guard: when matching carton by voice, prefer exact match on the carton number suffix, and if multiple matches exist, prefer the `open` one

### 3. Carton 1 Not Showing in Move Dialog
**Root cause**: The `MoveEggsDialog` receives `cartons` from the Cartons page, which fetches ALL cartons (not just open ones). It then filters `c.id !== sourceCartonId && c.status !== 'closed'`. If the user is moving FROM the open CRT-001 (`5ad8bd4f`), the other CRT-001 (`deab9df0`, status `full`) still appears but with 0 free slots, so it's disabled. The user expected CRT-001 to be available as a target -- but can't because it IS the source carton being filtered out, and the other CRT-001 is full.

**Fix**: 
- The MoveEggsDialog should also filter out `full` status cartons to reduce confusion
- Show the carton ID or a distinguishing label when duplicate names exist

## Changes

### `src/hooks/useEggVoiceCommands.tsx`
- Add "next", "copy" to `CONFIRM_PATTERNS`

### `src/components/duties/EggCollectionMode.tsx`
- Add error handling and fallback toast in `triggerReadbackConfirmation` -- if TTS fails, show the readback as a toast and still set `pendingConfirmation = true`
- Add console.log breadcrumbs in the confirm flow for debugging
- When matching carton by voice command, prefer `open` status cartons if multiple matches exist

### `src/components/MoveEggsDialog.tsx`
- Filter out cartons with status `full` in the target list (in addition to `closed`)
- When displaying cartons with duplicate names, append location or status info to distinguish them

### Database
- No schema changes needed
- Optionally rename the duplicate CRT-001 to avoid confusion (data fix via SQL)

## Technical Details

### Confirm flow trace (with fixes):

```text
User says "done"
  -> debounce 1.5s
  -> parseTranscript("done") returns [{ action: 'confirm' }]
  -> processLocalCommands returns { confirmedSave: true }
  -> Check: stagedEggsRef.current.length > 0? YES
  -> Check: pendingConfirmationRef.current? NO (first time)
  -> Call triggerReadbackConfirmationRef.current()
     -> buildReadbackText() -> "We got 3 blue eggs..."
     -> playAudio('readback') -> chime
     -> setPendingConfirmation(true)
     -> speakConfirmation(text) -> fetch edge function -> play audio
        -> ON FAILURE: toast the readback text, still await second confirm
User says "yes"/"save"/"done"/"copy"/"next"
  -> pendingConfirmationRef.current is TRUE
  -> stopSpeaking() + confirmAndSaveEggs()
```

### Carton voice matching fix:
```typescript
// When multiple cartons match, prefer 'open' status
const matches = cartons.filter(c => 
  c.carton_number.toLowerCase().includes(cmd.carton!.toLowerCase())
);
const matchedCarton = matches.find(c => c.status === 'open') || matches[0];
```
