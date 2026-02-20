import { toZonedTime } from 'date-fns-tz';

/**
 * Returns "today" as YYYY-MM-DD in the farm's configured timezone.
 * Falls back to America/New_York if no timezone is set.
 */
export function getFarmToday(farmTimezone: string | null | undefined): string {
  const tz = farmTimezone || 'America/New_York';
  const nowInFarmTz = toZonedTime(new Date(), tz);
  const year = nowInFarmTz.getFullYear();
  const month = String(nowInFarmTz.getMonth() + 1).padStart(2, '0');
  const day = String(nowInFarmTz.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
