

# Hybrid TTS: Free Browser Voice + Premium ElevenLabs

## Overview

Replace the always-on ElevenLabs TTS with a **two-tier voice system**:
- **Default (all users)**: Free `window.speechSynthesis` browser API -- zero cost, unlimited, works offline
- **Premium ("HD Voice")**: ElevenLabs TTS -- gated behind paid/Founding Member subscription tiers

## How It Works

The `useVoiceReadback` hook becomes tier-aware. It checks the user's subscription and picks the right engine automatically. Premium users get a toggle to switch between "Standard" and "HD" voice.

## Changes

### 1. Rewrite `src/hooks/useVoiceReadback.tsx`

- Add a `mode` parameter: `'browser'` (default) or `'elevenlabs'`
- **Browser mode**: Uses `window.speechSynthesis.speak()` with a `SpeechSynthesisUtterance`. Selects a natural-sounding English voice from `speechSynthesis.getVoices()`. Same `isSpeaking` / `stopSpeaking` / `speakConfirmation` API surface -- zero breaking changes for consumers.
- **ElevenLabs mode**: Keeps the existing fetch-to-edge-function logic, unchanged.
- Export a new `setVoiceMode` function so the UI can toggle it.
- Internally read subscription tier from `useSubscription` to determine which modes are available.

### 2. Update `src/components/duties/EggCollectionMode.tsx`

- Import `useSubscription` (already imported) to check `isFreeTier`
- Show an "HD Voice" toggle button (small sparkle icon) next to the voice controls **only for paid/Founding users**
- When toggled ON, call `setVoiceMode('elevenlabs')`; OFF reverts to `'browser'`
- Free tier users see no toggle -- they always get browser TTS
- Update the ElevenLabs badge: only show it when HD mode is active

### 3. Update `src/components/duties/HatchCheckMode.tsx`

- Same pattern: default to browser TTS, show HD toggle for premium users only
- Update ElevenLabs badge visibility

### 4. Update `src/components/qr/QuickCompleteCard.tsx`

- Same pattern for consistency

### 5. Update `src/components/ElevenLabsBadge.tsx`

- No code changes needed, but it will only render when HD mode is active (controlled by parent visibility)

## Technical Details

**Browser SpeechSynthesis implementation:**
```typescript
const speakBrowser = (text: string) => {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.05;
  utterance.pitch = 1.0;
  // Pick a good English voice
  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v => v.name.includes('Samantha'))
    || voices.find(v => v.lang.startsWith('en') && v.localService);
  if (preferred) utterance.voice = preferred;
  utterance.onend = () => setIsSpeaking(false);
  speechSynthesis.speak(utterance);
  setIsSpeaking(true);
};
```

**Tier gating logic:**
```typescript
const canUseHDVoice = !isFreeTier; // Paid, Founding, Alpha Founding
```

**HD Voice toggle UI** (compact, next to existing voice controls):
```
[Quick | Smart | Voice] [mic] [sparkle HD]
```
The sparkle button is only visible for premium users.

## Cost Impact

- Free tier: $0 ElevenLabs spend (browser API is free and unlimited)
- Premium tier: ElevenLabs costs only when HD is toggled ON -- optional per-session
- Estimated 90%+ reduction in API calls since most users will be on free tier or leave HD off

## Files to Modify

| File | Change |
|------|--------|
| `src/hooks/useVoiceReadback.tsx` | Add browser speechSynthesis engine, mode switching, tier awareness |
| `src/components/duties/EggCollectionMode.tsx` | Add HD Voice toggle for premium users, conditional ElevenLabs badge |
| `src/components/duties/HatchCheckMode.tsx` | Same HD toggle pattern |
| `src/components/qr/QuickCompleteCard.tsx` | Same HD toggle pattern |

