const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
const STORAGE_KEY = 'birdbrain_utm';

export interface UtmData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  referrer?: string;
  landed_at?: string;
  landing_url?: string;
}

export function captureUtmParams(): void {
  // Only capture once per session
  if (sessionStorage.getItem(STORAGE_KEY)) return;

  const params = new URLSearchParams(window.location.search);
  const data: UtmData = {};
  let hasUtm = false;

  for (const key of UTM_KEYS) {
    const val = params.get(key);
    if (val) {
      data[key] = val;
      hasUtm = true;
    }
  }

  data.referrer = document.referrer || undefined;
  data.landed_at = new Date().toISOString();
  data.landing_url = window.location.href;

  // Store even without UTM params so we capture referrer
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function getStoredUtmData(): UtmData | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UtmData;
  } catch {
    return null;
  }
}
