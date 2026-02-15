

# Voice ML Training Pipeline for Egg Collection

## Overview

Build a data collection and feedback loop system that captures every voice interaction during egg collection, stores the raw transcript alongside what the system parsed and what the user actually intended (confirmed vs. corrected). This labeled dataset becomes the foundation for training a custom ML model that replaces or augments the current regex/AI parsing.

## Current State

Right now, voice commands flow through two parsers with **zero data retention**:
- **Quick Mode**: Local regex parser (`useEggVoiceCommands.tsx`) -- fast but brittle
- **Smart Mode**: Lovable AI (Gemini) via `parse-egg-command` edge function -- accurate but costs money per call

Neither mode logs what was said, what was parsed, or whether the user accepted or corrected the result. Every voice interaction is lost after the session ends.

## What We'll Build

### Phase 1: Voice Interaction Logging (Data Collection)

Capture every voice interaction as a labeled training example:

```text
voice_training_logs
  - id (UUID, PK)
  - farm_id (UUID, FK farms)
  - user_id (UUID, FK profiles)
  - raw_transcript (TEXT) -- exactly what speech-to-text heard
  - parse_mode (TEXT: 'quick', 'smart') -- which parser was used
  - parsed_commands (JSONB) -- what the parser produced
  - final_commands (JSONB) -- what the user actually confirmed/corrected
  - was_corrected (BOOLEAN) -- did user modify the parsed result?
  - correction_type (TEXT: null, 'count', 'color', 'box', 'cancelled', 'other')
  - available_colors (TEXT[]) -- farm context at time of command
  - available_boxes (TEXT[]) -- nesting boxes available
  - available_cartons (TEXT[]) -- cartons available
  - confidence_score (FLOAT) -- parser confidence (from AI response or 1.0 for regex)
  - session_id (UUID) -- groups commands within one duty session
  - duration_ms (INTEGER) -- how long the transcript took to process
  - created_at (TIMESTAMPTZ)
```

This table captures the full lifecycle: what was heard, what was interpreted, and what the user actually meant.

### Phase 2: Instrumentation (Wiring Up Logging)

Modify the egg collection flow to automatically log every voice interaction:

1. **EggCollectionMode.tsx**: After a voice command is parsed (by either parser), log the raw transcript and parsed result. When the user confirms or cancels staged eggs, update the log with the final outcome.

2. **Create `useVoiceTrainingLogger` hook**: Encapsulates all logging logic:
   - `logParsedCommand(transcript, parsedCommands, parseMode)` -- called immediately after parsing
   - `logConfirmation(sessionId, finalCommands)` -- called when user says "done"/"save"
   - `logCorrection(sessionId, correctionType)` -- called when user cancels or modifies
   - Tracks session ID to group related commands

3. **parse-egg-command edge function**: Add response timing and confidence scoring to the AI response so we can track parse quality over time.

### Phase 3: Training Data Export + Analytics

1. **Admin dashboard widget** (`/admin` panel): Show voice accuracy metrics:
   - Total voice interactions logged
   - Correction rate (% of commands users modified)
   - Most common corrections (which colors/counts get misheard)
   - Quick Mode vs Smart Mode accuracy comparison
   - Top misheard phrases

2. **Export endpoint**: Edge function that exports training data as JSONL for fine-tuning:
   - Input: raw transcript + context (available colors, boxes)
   - Output: confirmed final commands
   - Only exports confirmed (not cancelled) interactions

### Phase 4: Custom Model Integration (Future)

Once sufficient data is collected (target: 1,000+ labeled examples), the dataset can be used to:
- Fine-tune a small language model specifically for egg collection commands
- Build a custom classifier that runs locally (no API cost)
- Identify farm-specific speech patterns (accents, slang, background noise profiles)

## Technical Details

### Logging Flow

```text
User speaks --> STT (browser/ElevenLabs) --> raw transcript
  |
  v
Parser (Quick or Smart) --> parsed commands
  |                              |
  v                              v
Log entry created         User sees staged eggs
  |
  v
User confirms/corrects --> final commands logged
  |
  v
was_corrected = (parsed != final)
```

### Session Tracking

Each duty session gets a unique session_id (generated when the duty page loads). All voice commands within that session share the ID, allowing us to reconstruct the full interaction timeline for training purposes.

### Privacy Considerations

- Voice audio is NOT stored -- only the text transcript
- Data is farm-scoped with RLS (farms can only see their own logs)
- Users can opt out via a setting (future)
- Export is admin-only

### Correction Detection Logic

```typescript
// When user confirms staged eggs
const wasModified = JSON.stringify(parsedCommands) !== JSON.stringify(finalStagedEggs);
const correctionType = detectCorrectionType(parsedCommands, finalStagedEggs);
// correctionType: 'count' if numbers differ, 'color' if colors differ, etc.
```

## Files to Create

| File | Purpose |
|------|---------|
| `src/hooks/useVoiceTrainingLogger.tsx` | Hook for logging voice interactions to the database |
| `supabase/functions/export-voice-training/index.ts` | Export training data as JSONL for ML pipelines |

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Instrument voice command flow with training logger |
| `supabase/functions/parse-egg-command/index.ts` | Add confidence scoring and timing metadata to responses |

## Database Migration

- Create `voice_training_logs` table with RLS (farm-scoped read/write)
- Index on `farm_id`, `created_at`, and `was_corrected` for analytics queries

## What This Enables

| Metric | Purpose |
|--------|---------|
| Correction rate over time | Measures if parsing is improving |
| Most misheard words | Identifies phonetic gaps in regex parser |
| Smart vs Quick accuracy | Justifies AI cost or proves regex is good enough |
| Farm-specific patterns | Personalizes parsing per farm's vocabulary |
| Training dataset | Foundation for custom ML model fine-tuning |

