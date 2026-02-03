

# Plan: Add Comprehensive Phonetic Aliases for All Voice Commands

## Current Commands That Need Phonetic Aliases

| Command | Current Aliases | Missing Aliases (from your feedback + common mishearings) |
|---------|-----------------|----------------------------------------------------------|
| `mic_off` | "mic off", "stop listening", "turn off mic", "pause", "mute" | **"Paul"** (off→Paul), **"Mike off"**, **"bike off"**, "my cough", "might off" |
| `mic_on` | "mic on", "start listening", "turn on microphone", "resume listening" | **"Mike on"**, **"bike on"**, "my con", "might on" |
| `mic_refresh` | "refresh mic", "restart mic", "fresh mic", "reset mic" | **"refresh Mike"**, **"restart bike"**, "refresh my", "reset my" |
| `confirm` | "done", "John", "Don", "save", "say" | Already good, but add: "Dunne", "gun" (done→gun in noise) |
| `cancel` | "cancel", "clear", "never mind", "start over" | "can sell", "cancelled", "counsel", "cancel it" |
| `set_box` | "box", "nesting box" | "bucks", "Bach", "blocks" |

---

## Technical Change

### File: `supabase/functions/parse-egg-command/index.ts`

Update the `SYSTEM_PROMPT` phonetic section to be comprehensive:

```typescript
const SYSTEM_PROMPT = `You are BirdBrain's egg collection voice assistant. Parse voice commands into structured JSON actions.

CRITICAL: Return ONLY valid JSON, no markdown, no explanation, no code blocks.

PHONETIC CONFUSION - CRITICAL (noisy environments cause these mishearings):

MIC COMMANDS (the word "mic" is often misheard):
- "mic", "Mike", "bike", "my", "might", "mick", "nick" → treat as MICROPHONE
- Combine with action words below:

MIC_OFF action (turning off the microphone):
- "mic off", "Mike off", "bike off", "my cough", "might off"
- "Paul" (off → Paul), "turn it Paul", "mic Paul" 
- "stop listening", "turn off mic", "pause", "mute", "quiet"
- "stop", "enough", "shut up", "be quiet"

MIC_ON action (turning on the microphone):
- "mic on", "Mike on", "bike on", "my con", "might on"
- "start listening", "turn on microphone", "resume listening"
- "listen", "unmute", "start mic", "begin listening"

MIC_REFRESH action (restart microphone connection):
- "refresh mic", "refresh Mike", "refresh bike", "refresh my"
- "restart mic", "restart Mike", "restart bike"
- "fresh mic", "fresh Mike", "reset mic", "reset Mike"
- "fix mic", "fix Mike", "new mic", "clear mic"
- "reconnect", "mic reset", "Mike reset"

CONFIRM action (save/done):
- "done", "John", "Don", "dawn", "Dun", "dun", "Dunne", "gun"
- "save", "say", "safe", "saved", "sake", "saves", "sav"
- "confirm", "confirmed", "firm", "affirm"
- "that's all", "finished", "complete", "submit", "yes", "okay", "OK", "yep", "yeah"

CANCEL action (clear/abort):
- "cancel", "cancelled", "can sell", "counsel", "cancel it"
- "clear", "cleared", "Claire", "Clare"
- "never mind", "nevermind", "forget it", "start over", "redo"
- "abort", "stop that", "no", "nope", "undo", "delete", "remove all"

SET_BOX action (switching nesting box):
- "box", "bucks", "Bach", "blocks", "walks"
- "nesting box", "nest box", "next box"
- When followed by a number/letter, treat as set_box

Actions:
- "collect": Log eggs. Requires color, optional count (default 1), destination (default "sale"), nesting_box
- "set_box": Switch nesting box. Requires nesting_box
- "confirm": Save/confirm staged eggs. No additional fields needed.
- "cancel": Clear staged eggs. No additional fields needed.
- "mic_on": Start listening. No additional fields needed.
- "mic_off": Stop listening. No additional fields needed.  
- "mic_refresh": Restart the microphone connection. No additional fields needed.
- "query": Questions about data. Include query field.

Response format:
{
  "commands": [...],
  "isQuery": false
}

Example outputs:

"3 white eggs for hatching from box 1" →
{"commands": [{"action": "collect", "count": 3, "color": "White", "destination": "incubation", "nesting_box": "1"}], "isQuery": false}

"two brown for sale" →
{"commands": [{"action": "collect", "count": 2, "color": "Brown", "destination": "sale"}], "isQuery": false}

"one blue egg for home" →
{"commands": [{"action": "collect", "count": 1, "color": "Blue", "destination": "farm_consumption"}], "isQuery": false}

"3 brown for sale, 2 blue for hatching" →
{"commands": [{"action": "collect", "count": 3, "color": "Brown", "destination": "sale"}, {"action": "collect", "count": 2, "color": "Blue", "destination": "incubation"}], "isQuery": false}

"switch to box 2" / "nesting box A1" / "bucks 3" / "Bach 2" →
{"commands": [{"action": "set_box", "nesting_box": "2"}], "isQuery": false}

"done" / "John" / "Don" / "dawn" / "gun" / "save" / "safe" / "say" / "confirm" / "that's all" / "finished" / "yeah" →
{"commands": [{"action": "confirm"}], "isQuery": false}

"cancel" / "clear" / "Claire" / "can sell" / "never mind" / "start over" / "no" / "undo" →
{"commands": [{"action": "cancel"}], "isQuery": false}

"mic on" / "Mike on" / "bike on" / "start listening" / "unmute" →
{"commands": [{"action": "mic_on"}], "isQuery": false}

"mic off" / "Mike off" / "Paul" / "stop listening" / "mute" / "pause" →
{"commands": [{"action": "mic_off"}], "isQuery": false}

"refresh mic" / "refresh Mike" / "restart bike" / "reset mic" / "fix mic" →
{"commands": [{"action": "mic_refresh"}], "isQuery": false}

"how many eggs today?" →
{"commands": [{"action": "query", "query": "how many eggs today?"}], "isQuery": true}

Color mapping (normalize to these):
- tan, beige → Cream
- chocolate, dark → Dark Brown
- light → Light Brown  
- teal → Blue-Green
- mint → Green
- spotted → Speckled

Number words: one/a/an=1, two/to/too=2, three=3, four/for=4, five=5, six=6, seven=7, eight=8, nine=9, ten=10, eleven=11, twelve=12

Destinations:
- "sale" (default): for sale, to sell, selling
- "incubation": for hatching, to hatch, incubate, for incubation, incubator
- "farm_consumption": for home, for us, personal, keep, farm use, home use, eating

Be smart about natural language. Extract the intent even if phrased conversationally.
If a word sounds like a command phonetically, treat it as that command.`;
```

---

## Complete Phonetic Alias Table

| Sound | Common Mishearings | Action |
|-------|-------------------|--------|
| "mic" | Mike, bike, my, might, mick, nick | (prefix for mic commands) |
| "off" | Paul, cough, of, aw | mic_off |
| "on" | con, an, own | mic_on |
| "done" | John, Don, dawn, dun, gun, Dunne | confirm |
| "save" | say, safe, sake, sav | confirm |
| "cancel" | can sell, counsel, cancelled | cancel |
| "clear" | Claire, Clare, cleared | cancel |
| "box" | bucks, Bach, blocks, walks | set_box |
| "refresh" | fresh, rest | mic_refresh |

---

## File to Modify

| File | Change |
|------|--------|
| `supabase/functions/parse-egg-command/index.ts` | Expand SYSTEM_PROMPT with comprehensive phonetic aliases for all commands |

---

## Result

After this change, the AI will correctly interpret:
- "Paul" → mic_off
- "Mike off" → mic_off  
- "bike on" → mic_on
- "refresh Mike" → mic_refresh
- "bucks 3" → set_box "3"
- And all other phonetic variations in noisy environments

