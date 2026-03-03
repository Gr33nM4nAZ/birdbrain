

## Investigation Results

Two distinct problems found:

### Problem 1: The cron job is not set up
The `cron.job` table is **empty** — the `generate-daily-duties` edge function has no scheduled trigger. The last duties were generated on **Feb 27**, and nothing has run since. Today is March 3, meaning **6 days of duties are missing**, including the Day 13 Candling milestone (start date Feb 18 + 13 = March 3).

### Problem 2: No notifications are created for incubation milestones
The `generate-daily-duties` function creates `duty_instances` records but **never inserts into the `notifications` table**. The only notifications this user has ever received are `duty_assigned` type from manual egg collection reminders. There is no code path that creates a notification when an incubation milestone duty is generated.

### Fix

**1. Set up the cron job** — Schedule `generate-daily-duties` to run daily at 5:00 AM UTC (matching the pattern seen in existing data: duties were created at `05:00:xx`). Use `pg_cron` + `pg_net` to call the edge function.

**2. Add notification creation to the duty generator** — After successfully inserting milestone duty instances (Part 3: incubation milestones), also insert a `notifications` record for the farm owner with type `duty_reminder`, title like "Day 13 Candling due today", and an `action_url` pointing to the duty. This ensures the notification bell lights up for important incubation events.

**3. Backfill today's missing duties** — Manually invoke `generate-daily-duties` to catch up on today's duties including the Day 13 Candling.

### Implementation Details

- **Cron SQL** (via insert tool, not migration): Enable `pg_cron` and `pg_net` extensions, then `cron.schedule('generate-daily-duties', '0 5 * * *', ...)` hitting the edge function URL with the anon key.
- **Notification insert** in `generate-daily-duties/index.ts`: After the milestone duties batch insert succeeds, query the farm owner and insert notification rows. Only for incubation milestones (not daily feed/water — those would be too noisy).
- **Manual invoke**: Call `generate-daily-duties` via `curl_edge_functions` to create today's missing duties immediately.

### Files to change
- `supabase/functions/generate-daily-duties/index.ts` — Add notification creation after incubation milestone duty inserts
- Database: Set up cron schedule (via SQL insert tool)

