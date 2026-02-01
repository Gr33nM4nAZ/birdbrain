
## Plan: Credit-Based Perplexity AI Voice Parsing for Paid Members

### Overview

You're absolutely right - a credit-based system is the smart approach since:
1. Different users will have vastly different usage rates
2. Perplexity API calls have a cost (tokens/requests)
3. It incentivizes users to use the quick local parser for simple commands and save AI credits for complex ones

### Current Architecture

| Component | Status | Purpose |
|-----------|--------|---------|
| `useUserCredits` hook | Exists | Tracks balance, spends credits |
| `usePerplexityParser` hook | Exists | Calls the edge function |
| `parse-egg-command` edge function | Exists | Calls Perplexity API |
| `feature_modules` table | Exists | Defines credit costs for features |

The `spendCredits` function already works for per-use consumption:
```typescript
spendCredits(amount: number, reason: string) → Promise<boolean>
```

### Implementation Plan

**1. Add a new feature module for AI Voice Parsing**

Insert a record in `feature_modules`:
- `module_key`: `ai_voice_parsing`
- `module_name`: `Smart Voice Commands`
- `credit_cost`: 1 (per use, not unlock)
- `is_premium`: true

**2. Gate access in EggCollectionMode**

Add logic to check:
- Is user a Founding Member? → Free AI parsing
- Is user on a paid plan? → Can use AI parsing (costs credits)
- Is user on Free tier? → Only local parsing available

**3. Add UI toggle for AI vs Local parsing**

Show a toggle in the voice section:
- "Quick Mode" (local, free, fast) - default
- "Smart Mode" (AI-powered, 1 credit/use) - optional

**4. Deduct credits per AI call**

When using Perplexity:
1. Check if user has credits (or is Founding Member)
2. Call the edge function
3. Deduct 1 credit with reason "Smart Voice Command"
4. Show remaining balance

**5. Update edge function to log usage**

Track usage in `ai_logs` table for analytics.

---

### Database Changes

```sql
-- Add AI Voice Parsing feature module
INSERT INTO feature_modules (
  module_key, module_name, description, credit_cost, 
  is_premium, icon_name, sort_order
) VALUES (
  'ai_voice_parsing', 
  'Smart Voice Commands', 
  'AI-powered natural language parsing for complex egg collection commands',
  1, -- 1 credit per use
  true,
  'Mic',
  20
);
```

---

### File Changes

| File | Change |
|------|--------|
| `EggCollectionMode.tsx` | Add toggle, integrate `usePerplexityParser` with credit gating |
| `usePerplexityParser.tsx` | Add credit consumption logic |
| `useUserCredits.tsx` | No changes needed |
| Migration | Add `ai_voice_parsing` to feature_modules |

---

### User Experience

**For Free Tier Users:**
- See "Quick Mode" only (local parsing)
- Tooltip: "Upgrade for Smart Voice Commands"

**For Paid/Founding Members:**
- Toggle between modes
- "Smart Mode" badge shows: "1 credit/use"
- After using: Toast shows "Understood! (X credits remaining)"

---

### Pricing Recommendation

| Credits per Use | Rationale |
|-----------------|-----------|
| 1 credit | Low enough to encourage use, Perplexity's "sonar" model is cheap |
| 2 credits | If you want it more premium |

Note: Users earn 100 credits per referral (from your referral system), so 1 credit/use means 100 AI voice commands per referral.

---

### Technical Details

**Credit check before AI parsing:**
```typescript
// In EggCollectionMode or usePerplexityParser
const canUseAI = isFoundingMember || isAlphaFoundingMember || isPaid;
const hasCredits = balance >= 1 || isFoundingMember || isAlphaFoundingMember;

const handleAIParse = async (transcript: string) => {
  // Founding members get free AI parsing
  if (!isFoundingMember && !isAlphaFoundingMember) {
    const spent = await spendCredits(1, 'Smart Voice Command');
    if (!spent) {
      toast({ title: 'Not enough credits', variant: 'destructive' });
      return;
    }
  }
  
  // Call Perplexity
  const commands = await parseWithAI(transcript, availableColors);
  // ... stage eggs
};
```

**UI Toggle:**
```tsx
<ToggleGroup type="single" value={parseMode} onValueChange={setParseMode}>
  <ToggleGroupItem value="local" className="text-xs">
    Quick Mode
  </ToggleGroupItem>
  <ToggleGroupItem 
    value="ai" 
    disabled={!canUseAI}
    className="text-xs"
  >
    Smart Mode
    {canUseAI && <Badge variant="outline" className="ml-1">1 cr</Badge>}
  </ToggleGroupItem>
</ToggleGroup>
```
