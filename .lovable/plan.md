
## Plan: Move Voice Mode Toggle Next to Top Mic Button

### The Problem

Currently the UI layout is:
1. Top: Session stats + Voice mic button
2. Staged eggs preview
3. Egg destination selector
4. Active carton
5. Nesting box selection
6. **Tap to Stage card** with colors → Voice mic (duplicate!) → Voice Mode toggle (buried!)

The Quick Mode / Smart Mode toggle is hidden after scrolling through all the color buttons.

### The Fix

Move the Voice Mode toggle to sit **directly beside the top mic button** where it's immediately visible and accessible.

### Updated Layout

```text
┌─────────────────────────────────────────────────────────┐
│ 📋 saved   🔥 streak!     [Quick|Smart] [🎤 Voice]      │  ← Mode toggle + mic together
└─────────────────────────────────────────────────────────┘
```

### Code Changes

**File: `src/components/duties/EggCollectionMode.tsx`**

1. **Move the Voice Mode toggle** from lines 1069-1130 (inside "Tap to Stage" card) to lines 710-745 (next to the top mic button)

2. **Remove the duplicate mic button** at lines 1013-1032 (inside "Tap to Stage" card header) - only need ONE mic button

3. **Clean up the bottom section** - remove the now-empty "Voice Mode" panel from the color picker card

### New Top Section Layout

```tsx
{/* Session stats + Voice Mode + Mic Button (Top) */}
<div className="mt-4 flex items-center justify-between gap-2">
  <div className="flex items-center gap-3 flex-wrap">
    <div className="flex items-center gap-2 bg-primary/10 rounded-full px-3 py-1">
      <Sparkles className="h-4 w-4 text-primary" />
      <span className="font-medium text-sm">{sessionEggs.length} saved</span>
    </div>
    {streak > 1 && (
      <div className="flex items-center gap-1 bg-farm-gold/20 text-farm-gold rounded-full px-3 py-1 animate-pulse">
        <span className="font-bold">{streak}x</span>
        <span>streak!</span>
      </div>
    )}
  </div>
  
  {/* Voice Controls - Mode Toggle + Mic Button together */}
  <div className="flex items-center gap-2">
    {/* Voice Mode Toggle */}
    <ToggleGroup 
      type="single" 
      value={parseMode} 
      onValueChange={(val) => val && setParseMode(val as 'local' | 'ai')}
      className="bg-muted rounded-lg p-0.5"
    >
      <ToggleGroupItem 
        value="local" 
        className="text-xs px-2 py-1 data-[state=on]:bg-background"
      >
        <Zap className="h-3 w-3 mr-1" />
        Quick
      </ToggleGroupItem>
      <ToggleGroupItem 
        value="ai" 
        disabled={!canUseAI || (!hasCreditsForAI && !isFoundingMember && !isAlphaFoundingMember)}
        className={cn(
          "text-xs px-2 py-1 data-[state=on]:bg-amber-500 data-[state=on]:text-white",
          !canUseAI && "opacity-50"
        )}
      >
        <Sparkles className="h-3 w-3 mr-1" />
        Smart
        {canUseAI && !isFoundingMember && !isAlphaFoundingMember && (
          <Badge variant="outline" className="ml-1 text-[10px] px-1">
            1cr
          </Badge>
        )}
      </ToggleGroupItem>
    </ToggleGroup>
    
    {/* Mic Button */}
    <Button
      variant={isListening ? "destructive" : "default"}
      size="sm"
      className={cn(
        "gap-2 transition-all min-w-[100px]",
        isListening && "animate-pulse"
      )}
      onClick={isListening ? stopListening : startListening}
      disabled={isConnecting}
    >
      {isConnecting ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isListening ? (
        <MicOff className="h-4 w-4" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
      {isConnecting ? '...' : isListening ? 'Stop' : 'Voice'}
    </Button>
  </div>
</div>

{/* Credit balance indicator when Smart Mode active */}
{parseMode === 'ai' && !isFoundingMember && !isAlphaFoundingMember && (
  <div className="mt-2 text-right">
    <Badge variant="outline" className="text-xs">
      {creditBalance} credits remaining
    </Badge>
  </div>
)}
```

### Summary of Changes

| Location | Change |
|----------|--------|
| Lines 710-745 | Add Voice Mode toggle next to mic button |
| Lines 1013-1032 | Remove duplicate mic button from "Tap to Stage" header |
| Lines 1069-1130 | Remove Voice Mode section from color picker card |

### Result

- **Before**: Toggle hidden after 12+ color buttons
- **After**: Toggle visible immediately next to the mic button
- One mic button instead of two
- Cleaner UI with voice controls grouped together
