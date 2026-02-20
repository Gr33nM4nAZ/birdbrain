

# Fix: Use Egg Count Number (Before Color), Not Last Number Spoken

## Problem

When a user says "5 white eggs from nesting box A2 going into carton 3", the parser should use **5** as the egg count. Currently it can use **3** (the carton number) because:

1. The carton-stripping regex is too narrow -- phrases like "going into carton 3", "into carton 3", "in carton 3" may not always be caught by the current pattern
2. Even after stripping, the word-by-word loop overwrites `count` with **every** number it encounters, so the **last** number wins instead of the one directly tied to the egg color

## Solution: Two-Part Fix

### Part 1: Stronger context stripping

Expand the carton and box strip patterns to catch more natural speech variations:

| Current Pattern | Misses | New Pattern |
|----------------|--------|-------------|
| `carton\|cart\|car ten\|carbon` | "going into carton 3", "in carton 3", "to carton 3" | Add optional leading words: `(?:going\s+)?(?:in\|into\|to\|for)\s+` prefix, plus keep existing direct match |
| `box\|bucks\|...` | "from box A2", "in box 3" | Add optional `(?:from\|in\|at)\s+` prefix |

### Part 2: Positional number extraction (the key fix)

Instead of the current approach where every number overwrites `count`, change the logic to **prefer the number that appears immediately before the color word**:

```text
Current: Loop all words, last number wins
    "5 white eggs from nesting box a2 going into carton 3"
     ^count=5  ...                              ^count=3 (WRONG!)

Fixed: Find the number closest-before the color word
    "5 white eggs from nesting box a2 going into carton 3"
     ^--- this is right before "white", so count=5 (CORRECT!)
```

The algorithm change in the segment parsing loop:
- Track each number's position (index) in the word array
- Track the color's position (index) in the word array
- After scanning, use the number whose index is closest-before (or closest-to) the color word
- If no number found near the color, default to 1

## Technical Details

**File: `src/hooks/useEggVoiceCommands.tsx`**

### 1. Expand `stripCartonReference` (line 113)

Add broader patterns that handle "going into carton 3", "in carton 3", "to carton 3", "for carton 3", plus phonetic variants like "car in", "cart in".

### 2. Expand `stripBoxReference` (line 129)

Add "from box", "in box", "at box" prefixes to catch more natural phrasing.

### 3. Rewrite the segment parsing loop (lines 240-294)

Replace the simple "last number wins" loop with positional logic:

```typescript
// For each segment, find numbers and colors with their positions
let numbers: { value: number; index: number }[] = [];
let colorInfo: { color: string; index: number } | null = null;

for (let i = 0; i < words.length; i++) {
  const word = words[i];
  // Check for number (digit or word)
  const digit = parseInt(word, 10);
  if (!isNaN(digit) && digit > 0 && digit <= 144) {
    numbers.push({ value: digit, index: i });
  } else if (WORD_TO_NUM[word]) {
    numbers.push({ value: WORD_TO_NUM[word], index: i });
  }
  // Check for color
  // ... (existing color matching logic, but track index)
}

// Pick the number closest-before the color
let count = 1;
if (colorInfo && numbers.length > 0) {
  const beforeColor = numbers.filter(n => n.index < colorInfo.index);
  if (beforeColor.length > 0) {
    // Use the number immediately before the color
    count = beforeColor[beforeColor.length - 1].value;
  } else {
    // Fallback: use the first number in the segment
    count = numbers[0].value;
  }
} else if (numbers.length > 0) {
  count = numbers[0].value;
}
```

This ensures "5 white eggs going into carton 3" correctly yields count=5 even if stripping somehow misses the carton reference.

### 4. Increase max egg count

Currently capped at 20 (`digit <= 20`). Increase to 144 (a gross, which is a standard egg case quantity) to support larger operations.

## Files to Modify

| File | Change |
|------|--------|
| `src/hooks/useEggVoiceCommands.tsx` | Expand strip patterns + rewrite number selection to use positional/proximity logic |

No database or backend changes needed.

