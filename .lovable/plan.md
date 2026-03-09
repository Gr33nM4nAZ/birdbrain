

## Plan: Duty Triggers System (Module 12)

### What It Does
Automatically creates duty instances when specific farm events occur. For example:
- Bird health status changes to "sick" → Creates 7 daily "Health Check" duties
- Incubation batch created → Creates daily "Temp & Humidity Check" duties for the batch duration

### Current State
- `farm_duties` table exists but lacks trigger columns
- Duty instances are created manually or by the hourly `generate-daily-duties` Edge Function
- No event-driven auto-creation

---

### Implementation

#### 1. Database Migration
Add columns to `farm_duties`:
```sql
ALTER TABLE farm_duties
ADD COLUMN trigger_event TEXT,
ADD COLUMN trigger_duration_days INTEGER;
```

Supported trigger events: `BIRD_SICK`, `BIRD_HEALS`, `INCUBATION_BATCH_CREATED`, `BROODER_BATCH_STARTED`

#### 2. Database Trigger Function
Create `handle_bird_health_change()` — fires when `farm_birds.health_status` changes to/from "sick":
- If bird becomes sick: find matching `farm_duties` with `trigger_event = 'BIRD_SICK'`, create X duty instances (one per day for `trigger_duration_days`)
- If bird heals: find matching duties with `trigger_event = 'BIRD_HEALS'`, create single duty

Create `handle_incubation_batch_created()` — fires on `incubation_batches` insert:
- Find duties with `trigger_event = 'INCUBATION_BATCH_CREATED'`
- Create daily duty instances for the batch's incubation period

#### 3. UI: Duty Templates Page Update
Update `src/pages/DutyTemplates.tsx`:
- Add "Trigger" dropdown when editing/creating a duty (None, Bird Sick, Incubation Started, etc.)
- Add "Duration (days)" input when trigger is selected
- Show trigger badge on duty cards

#### 4. Seed Default Triggered Duties
Insert via `handle_new_farm()` trigger or as global templates:
- "Daily Sick Bird Check" — `trigger_event: BIRD_SICK`, `trigger_duration_days: 7`

---

### Files Changed
- **Migration**: Add `trigger_event` and `trigger_duration_days` columns + DB trigger functions
- **`src/pages/DutyTemplates.tsx`**: Add trigger configuration UI
- **`src/components/duties/DutyCard.tsx`**: Show trigger badge

