

## Plan: Integrate ElevenLabs Speech-to-Text with Affiliate Branding

### Overview
Replace the problematic browser-based Web Speech API with ElevenLabs' reliable realtime transcription (`scribe_v2_realtime`). This provides consistent cross-device performance and eliminates the echo/duplication issues. We'll also add a "Powered by ElevenLabs" badge with your affiliate link.

---

## Step-by-Step: Getting Your ElevenLabs API Key

Based on your screenshots, you're on the right screen. Here's exactly what to do:

### 1. Configure API Key Permissions
In the "Create API Key" screen, enable these permissions:
- **Speech to Text**: Toggle to "Access" ✓
- All other permissions can remain as "No Access" (keeps it minimal/secure)

### 2. Click "Create Key"
After clicking, ElevenLabs will display your API key **once**. Copy it immediately!

### 3. Add the Key to Your Project
Once you have the key, I'll prompt you to add it as a secret called `ELEVENLABS_API_KEY`. This will securely store it and make it available to edge functions.

---

## Technical Implementation

### Part 1: New Edge Function for Realtime Token Generation

**File: `supabase/functions/elevenlabs-scribe-token/index.ts`**

Creates single-use tokens for the realtime transcription WebSocket connection. Tokens expire after 15 minutes.

```typescript
serve(async (req) => {
  const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
  
  const response = await fetch(
    "https://api.elevenlabs.io/v1/single-use-token/realtime_scribe",
    {
      method: "POST",
      headers: { "xi-api-key": ELEVENLABS_API_KEY },
    }
  );
  
  const { token } = await response.json();
  return new Response(JSON.stringify({ token }));
});
```

### Part 2: New Hook Using ElevenLabs React SDK

**File: `src/hooks/useElevenLabsVoice.tsx`**

Replace the browser Web Speech API with ElevenLabs `useScribe` hook:

| Feature | Browser API (Current) | ElevenLabs (New) |
|---------|----------------------|------------------|
| Reliability | Inconsistent | Cloud-based, consistent |
| Duplication | Common issue | Built-in deduplication |
| Silence handling | Browser-dependent | VAD (Voice Activity Detection) |
| Cross-device | Varies by browser | Same everywhere |

```typescript
import { useScribe } from "@elevenlabs/react";

export function useElevenLabsVoice(options) {
  const scribe = useScribe({
    modelId: "scribe_v2_realtime",
    commitStrategy: "vad", // Auto-segments on silence
    onCommittedTranscript: (data) => {
      options?.onTranscript?.(data.text);
    },
  });
  
  const startListening = async () => {
    // Get token from edge function
    const { data } = await supabase.functions.invoke("elevenlabs-scribe-token");
    await scribe.connect({
      token: data.token,
      microphone: { echoCancellation: true, noiseSuppression: true },
    });
  };
  
  return { isListening: scribe.isConnected, startListening, stopListening: scribe.disconnect };
}
```

### Part 3: Affiliate Branding Component

**File: `src/components/ElevenLabsBadge.tsx`**

A small badge with hover tooltip and affiliate link:

```text
┌──────────────────────────────────────────────────┐
│  🎙️ Powered by ElevenLabs  [?]                   │
│     └─ hover shows tooltip + affiliate link      │
└──────────────────────────────────────────────────┘
```

**Tooltip content:**
> "Voice transcription powered by ElevenLabs AI. Get your own voice features at ElevenLabs."

With clickable link to: `https://try.elevenlabs.io/BirdBrain`

### Part 4: Update QuickCompleteCard

**File: `src/components/qr/QuickCompleteCard.tsx`**

| Change | Description |
|--------|-------------|
| Replace `useVoiceInput` | Use new `useElevenLabsVoice` hook |
| Add ElevenLabsBadge | Show below the notes textarea |
| Add fallback | If ElevenLabs unavailable, show manual text input only |

---

## Files to Create/Modify

| File | Action |
|------|--------|
| `supabase/functions/elevenlabs-scribe-token/index.ts` | **CREATE** - Edge function for token generation |
| `supabase/config.toml` | **MODIFY** - Add function config |
| `src/hooks/useElevenLabsVoice.tsx` | **CREATE** - New hook using ElevenLabs SDK |
| `src/components/ElevenLabsBadge.tsx` | **CREATE** - Affiliate branding component |
| `src/components/qr/QuickCompleteCard.tsx` | **MODIFY** - Use new hook + add badge |
| `package.json` | **MODIFY** - Add `@elevenlabs/react` dependency |

---

## Dependency

```bash
npm install @elevenlabs/react
```

---

## User Experience After Implementation

1. User taps mic button on QR scan completion
2. Request microphone permission (once per session)
3. Edge function generates single-use token
4. WebSocket connects to ElevenLabs realtime transcription
5. User speaks naturally - VAD handles pauses automatically
6. Final transcription appears in notes field (no echoes/duplicates)
7. "Powered by ElevenLabs" badge visible with affiliate link

---

## Affiliate Branding Details

The badge will appear near the voice input area:

```text
┌─────────────────────────────────────────────────────────────┐
│  [Textarea for notes]                           [🎙️ Mic]   │
├─────────────────────────────────────────────────────────────┤
│  Voice powered by ElevenLabs [ⓘ]                            │
│                                                             │
│  Hover/tap [ⓘ] shows:                                       │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Professional AI voice transcription.                │    │
│  │ Try ElevenLabs for your projects →                  │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

---

## Next Steps After Approval

1. I'll prompt you to add your `ELEVENLABS_API_KEY` as a secret
2. Create the edge function and React components
3. Install the ElevenLabs React SDK
4. Test the voice transcription on QR scan completion

