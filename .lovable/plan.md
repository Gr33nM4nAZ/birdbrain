

## Plan: Make Duties Clickable, Uncomplete-able, and Editable

### Problems Identified
1. **DutyCard (non-compact)** is not wrapped in a `<Link>` -- only the compact variant is clickable. The full card has no navigation, just "Start" and "Continue" buttons.
2. **Completed duties** have zero actions -- no way to uncomplete or view details.
3. **DutyDetail page** disables notes and checklist when completed, with no "Uncomplete" option.

### Changes

#### 1. Make DutyCard Clickable (`src/components/duties/DutyCard.tsx`)
- Wrap the entire non-compact card in a `<Link to={/duties/${duty.id}}>` (or use `onClick` + `useNavigate` to avoid nesting issues with bulk checkboxes)
- In bulk mode, prevent navigation on card click (only checkbox should toggle)
- Keep "Start" button as a shortcut action that also navigates

#### 2. Add Uncomplete to DutyDetail (`src/pages/DutyDetail.tsx`)
- Add a `handleUncomplete` function: updates status back to `pending`, clears `completed_at` and `completed_by_user_id`
- Show an "Uncomplete" / "Reopen" button when `duty.status === 'completed'`
- Enable notes editing even on completed duties (allow saving notes independently)
- Enable checklist toggling on completed duties

#### 3. Make Notes Editable on Completed Duties (`src/pages/DutyDetail.tsx`)
- Remove `disabled={duty.status === 'completed'}` from Textarea and ChecklistProgress
- Add a "Save Notes" button that persists changes without changing status

### Technical Details
- Navigation: Use `useNavigate` with `onClick` on the card wrapper `div` instead of `<Link>` to avoid nested link/button issues and to conditionally skip navigation in bulk mode
- Uncomplete resets status to `pending`, nulls `completed_at` and `completed_by_user_id`
- Also fix the console warning about refs on `Badge`/`DutySection` by ensuring they aren't passed refs inappropriately

### Files Changed
- `src/components/duties/DutyCard.tsx` -- make entire card clickable
- `src/pages/DutyDetail.tsx` -- add uncomplete button, enable editing on completed duties
- `src/pages/Duties.tsx` -- minor: ensure completed filter shows clickable cards

