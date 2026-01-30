

## Plan: Voice-First Farming Experience + Credits Hiding

### Part 1: Hide Credits Feature (Quick Win)

**Goal:** Keep credits tracking active in the database but hide all UI references.

#### Changes Required

| File | Change |
|------|--------|
| `src/App.tsx` | Remove or comment out the `/credits` route |
| `src/components/AppSidebar.tsx` | Already has Features commented out; no credits link visible |
| `src/components/UpgradeWithCreditsDialog.tsx` | Hide the credits balance display and "unlock with credits" option |
| Any footer/account links | Remove links to credits history |

**Result:** Referrals still track and credits accumulate in the database, but users cannot see or spend them until the feature is validated.

---

### Part 2: Voice-First Experience Assessment

#### Current State

The app already has ElevenLabs STT integrated via the `useElevenLabsVoice` hook:
- Used in `QuickCompleteCard.tsx` for QR scan notes
- Uses `scribe_v2_realtime` model with Voice Activity Detection (VAD)
- Auto-segments speech on silence and commits transcripts

#### Two Approaches for Voice-First

**Option A: Continuous Listening Mode (Full Hands-Free)**

The user wants the app to listen continuously while open, interpreting voice commands like:
- "Collected 3 brown eggs"
- "Carton is full"
- "Mark for incubation"

**Technical Requirements:**
1. Background microphone access while page is visible
2. Natural Language Understanding (NLU) to parse commands
3. Command-to-action mapping (voice intent detection)
4. Audio feedback for confirmations

**Challenges:**
- ElevenLabs STT provides transcription, not intent detection
- Would need Lovable AI (Gemini) to parse transcripts into commands
- Continuous listening burns ElevenLabs API credits rapidly
- Battery drain on mobile devices
- Privacy concerns with always-on mic

**Implementation Effort:** High - requires command parser, NLU integration, audio feedback system

**Option B: Enhanced Mic Buttons (Pragmatic MVP)**

Keep the current tap-to-speak pattern but make it more prominent and seamless:
1. Large, always-visible mic button in egg collection UI
2. Voice input for egg counts/colors: "Three brown, two white"
3. Voice notes throughout the app
4. Smart parsing of egg collection commands

**Advantages:**
- Builds on existing ElevenLabs integration
- Lower API costs (only active when button pressed)
- More predictable behavior
- Works today with minimal changes

---

### Recommendation for MVP

**Go with Option B (Enhanced Mic Buttons)** with these specific improvements:

#### Phase 1: Voice Commands for Egg Collection

Add voice input to the `EggCollectionMode` component:

```
User says: "Three brown eggs"
System: Adds 3 brown eggs to carton, confirms with haptic/audio
```

**Implementation:**
1. Add mic button to egg collection UI
2. On transcript received, parse with simple regex or Lovable AI:
   - Extract count: "three" → 3
   - Extract color: "brown" → Brown
   - Execute: call `collectEgg(color)` N times
3. Provide audio/visual confirmation

#### Phase 2: Voice Notes Everywhere

Add the same `useElevenLabsVoice` pattern to:
- Duty completion notes
- Incubation batch notes
- Bird health observations
- Any textarea in the app

#### Phase 3: Smart Command Parsing (Post-MVP)

Use Lovable AI to parse more complex commands:
- "Carton CRT-005 is full"
- "Mark the rest for incubation"
- "Two eggs were cracked, discard them"

---

### Meta Glasses Compatibility

**Current Reality:**
- Meta Ray-Ban glasses use a companion mobile app, not a built-in browser
- The glasses stream audio/video to the paired phone
- BirdBrain would run on the phone; glasses provide the mic/camera
- Meta's Wearables SDK is in developer preview (limited availability)

**What Works Today:**
- User wears Meta glasses
- Phone runs BirdBrain in browser or PWA
- User taps phone screen to activate voice input
- Speaks through glasses microphone (Bluetooth-connected)
- Transcription works normally via ElevenLabs

**Future Integration (When SDK is Public):**
- Native mobile app (Capacitor) could integrate Meta Wearables SDK
- Access glasses camera for AI egg counting
- Voice activation through glasses without touching phone

**MVP Approach:** Focus on touch-to-speak with any Bluetooth mic (Meta glasses, AirPods, etc.). The audio routing is handled by the phone OS automatically.

---

### Automatic Marketplace Posting

**Vision:** When a carton is marked "full", auto-generate a listing for Craigslist/FB Marketplace.

**Technical Reality:**
- Craigslist has no public API; would require scraping/automation (risky)
- Facebook Marketplace API is limited to business accounts
- Both platforms actively block automated posting

**Pragmatic Alternative:**
1. When carton is full, generate a pre-formatted listing:
   - Photo suggestion (or AI-generated image)
   - Title: "Farm Fresh Eggs - 1 Dozen"
   - Description with egg colors and count
   - Price (from settings)
2. One-tap copy or share to clipboard
3. User pastes into Craigslist/FB Marketplace manually

This matches the existing `ShareProfileDialog` pattern for Facebook sharing.

---

### Implementation Summary

| Priority | Feature | Effort | Description |
|----------|---------|--------|-------------|
| 1 | Hide Credits UI | Low | Remove routes and hide balance displays |
| 2 | Mic Button in Egg Collection | Medium | Add voice input to `EggCollectionMode` |
| 3 | Parse Egg Commands | Medium | "Three brown eggs" → 3 brown eggs added |
| 4 | Carton Full → Listing Generator | Medium | Pre-format marketplace post for copy/paste |
| 5 | Voice Notes Everywhere | Low | Reuse `useElevenLabsVoice` in more places |
| 6 | Audio/Haptic Feedback | Low | Confirm actions with sound/vibration |

---

### Technical Details

#### Voice Command Parser (Egg Collection)

```typescript
// Example parsing logic using Lovable AI
interface EggCommand {
  action: 'collect' | 'remove' | 'mark_incubation' | 'unknown';
  count: number;
  color: string | null;
}

async function parseEggCommand(transcript: string): Promise<EggCommand> {
  // Call edge function with Lovable AI to parse intent
  const { data } = await supabase.functions.invoke('parse-egg-command', {
    body: { transcript }
  });
  return data;
}
```

#### Marketplace Listing Generator

```typescript
function generateMarketplaceListing(carton: Carton, eggs: Egg[]): string {
  const colorCounts = getColorStats(eggs);
  const colorList = colorCounts.map(c => `${c.count} ${c.color}`).join(', ');
  
  return `🥚 Farm Fresh Eggs - ${eggs.length} Count

${colorList}

Collected fresh today from our backyard flock. 
Unwashed, refrigerator-ready.

$${carton.pricePerDozen || 5}/dozen

📍 [Your Location]
🐔 Powered by BirdBrain`;
}
```

---

### Answer to Your Question

**For MVP, stick with clicking the mic button** - it's reliable, cost-effective, and works today with any Bluetooth microphone including Meta glasses.

The continuous listening mode is technically possible but would require significant engineering for command parsing, and the API costs would be substantial. It's better suited for a dedicated native app in the future.

The real magic is in making the mic buttons big, accessible, and smart about parsing what users say. If a farmer says "three brown, two blue" while holding their phone, those eggs get logged instantly.

