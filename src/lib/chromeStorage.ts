import {
  DEFAULT_SETTINGS,
  type PendingAction,
  type RecentItem,
  type StudioSettings,
} from '../types/qr';

const KEYS = {
  RECENT: 'qr_studio_recent',
  PENDING: 'qr_studio_pending',
  SETTINGS: 'qr_studio_settings',
} as const;

const hasChromeStorage = () =>
  typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);

async function storageGet<T>(key: string, fallback: T): Promise<T> {
  try {
    if (hasChromeStorage()) {
      const result = await chrome.storage.local.get(key);
      return (result[key] as T | undefined) ?? fallback;
    }
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function storageSet<T>(key: string, value: T): Promise<void> {
  try {
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [key]: value });
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors gracefully
  }
}

async function storageRemove(key: string): Promise<void> {
  try {
    if (hasChromeStorage()) {
      await chrome.storage.local.remove(key);
      return;
    }
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export async function getRecentItems(): Promise<RecentItem[]> {
  return storageGet<RecentItem[]>(KEYS.RECENT, []);
}

export async function pushRecentItem(item: RecentItem): Promise<RecentItem[]> {
  const existing = await getRecentItems();
  const deduped = existing.filter(
    (x) => !(x.encodedContent === item.encodedContent && x.payloadType === item.payloadType),
  );
  const next = [item, ...deduped].slice(0, 12);
  await storageSet(KEYS.RECENT, next);
  return next;
}

export async function clearRecentItems(): Promise<void> {
  await storageSet(KEYS.RECENT, []);
}

export async function setPendingAction(action: PendingAction): Promise<void> {
  await storageSet(KEYS.PENDING, action);
}

export async function consumePendingAction(): Promise<PendingAction | null> {
  const action = await storageGet<PendingAction | null>(KEYS.PENDING, null);
  if (action) {
    await storageRemove(KEYS.PENDING);
  }
  return action;
}

export async function getSettings(): Promise<StudioSettings> {
  const stored = await storageGet<Partial<StudioSettings>>(KEYS.SETTINGS, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(partial: Partial<StudioSettings>): Promise<StudioSettings> {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await storageSet(KEYS.SETTINGS, next);
  return next;
}
