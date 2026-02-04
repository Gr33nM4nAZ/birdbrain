

# Plan: Redesign ElevenLabs Affiliate Badge for Maximum Visibility

## The Problem

Looking at your screenshot, the current "Voice powered by..." text is:
- Cramped next to the Voice button with no room to breathe
- Cut off and unreadable on mobile
- Too small (`text-xs`) to be noticed
- Split across two lines awkwardly
- Not visually appealing or click-worthy

## Industry Standard Examples

"Powered by" badges from companies like Stripe, Recurly, and Contentful typically:
1. **Stand alone on their own line** - not crammed next to other UI elements
2. **Use a pill/badge design** - subtle background color to make it stand out
3. **Include the partner logo** - makes it more recognizable and trustworthy
4. **Are fully clickable** - the entire badge is one link, not just part of it
5. **Have clear CTA on hover** - tooltip or visual feedback encouraging clicks

## Solution Design

Create a proper affiliate badge that appears on its own line below the mode toggle controls:

```text
┌────────────────────────────────────────────────────┐
│  Egg Collection                                    │
│  Tap a color to stage • 0 eggs today               │
│                                                    │
│  [0 saved] [Quick] [Smart]    [🎤 Voice]           │
│                                                    │
│        ────────────────────────────────            │
│        🎙️ Voice powered by ElevenLabs →            │
│        ────────────────────────────────            │
│                                                    │
└────────────────────────────────────────────────────┘
```

## Technical Changes

### File: `src/components/ElevenLabsBadge.tsx`

Completely redesign the badge component:

**New Design:**
- **Full-width clickable link** on its own line
- **Pill/badge style** with subtle background (`bg-muted/50`)
- **Microphone icon** to associate with voice feature
- **ElevenLabs name prominent** - larger text, bold
- **Arrow/external icon** to indicate it's clickable
- **Hover state** - background darkens, underline appears

```typescript
export function ElevenLabsBadge({ className, variant = 'inline' }: Props) {
  // variant: 'inline' (compact) or 'banner' (full-width, prominent)
  
  if (variant === 'banner') {
    return (
      <a
        href={AFFILIATE_LINK}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 py-2 px-4 
                   bg-muted/40 hover:bg-muted/60 rounded-lg 
                   text-sm text-muted-foreground hover:text-foreground
                   transition-all group border border-border/50"
      >
        <Mic className="h-4 w-4" />
        <span>Voice powered by</span>
        <span className="font-semibold text-foreground">ElevenLabs</span>
        <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
      </a>
    );
  }
  
  // Existing inline version for other uses
  return (/* current implementation */);
}
```

### File: `src/components/duties/EggCollectionMode.tsx`

Move the badge to its own dedicated section below the voice controls:

```typescript
{/* Voice Controls Row */}
<div className="flex items-center gap-2">
  <ToggleGroup>...</ToggleGroup>
  <Button>Voice</Button>
  {/* Remove ElevenLabsBadge from here */}
</div>

{/* ElevenLabs Attribution - Prominent, own line */}
{isOnline && (
  <div className="mt-3 pt-3 border-t border-border/30">
    <ElevenLabsBadge variant="banner" />
  </div>
)}
```

## Visual Specification

| Property | Current | New (Banner Variant) |
|----------|---------|---------------------|
| Placement | Inline, cramped | Own line, centered |
| Text size | `text-xs` (12px) | `text-sm` (14px) |
| Clickable area | Just "ElevenLabs" text | Entire badge |
| Background | None | Subtle pill (`bg-muted/40`) |
| Border | None | Subtle (`border-border/50`) |
| Icon | Tiny info icon | Microphone + external link |
| Hover | Underline only | Background + icon reveal |

## Files to Modify

| File | Change |
|------|--------|
| `src/components/ElevenLabsBadge.tsx` | Add `variant` prop with 'banner' option for prominent display |
| `src/components/duties/EggCollectionMode.tsx` | Move badge to dedicated section below voice controls |

## Result

After this change:
1. **Readable** - Full text visible, never cut off
2. **Clickable** - Large tap target, entire badge is a link
3. **Professional** - Industry-standard "powered by" pattern
4. **Prominent** - Own line with visual separation
5. **Mobile-first** - Designed to work perfectly on small screens

