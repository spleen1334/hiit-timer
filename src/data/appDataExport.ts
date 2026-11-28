import { readLocalStorageItem } from './localStorage';
import { APP_LOCAL_STORAGE_KEYS, BODY_HEIGHT_KEY, BODY_METRICS_KEY, type AppLocalStorageKey } from './storageKeys';
import { loadBodyData, type BodyDataSnapshot } from './bodyData';

type AppDataExport = {
  version: 3;
  exportedAt: string;
  localStorage: Partial<Record<AppLocalStorageKey, string>>;
  body: BodyDataSnapshot;
};

const padDatePart = (value: number) => String(value).padStart(2, '0');

export function getAppDataExportFilename(date = new Date()) {
  return `pulse-trainer-${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}-${padDatePart(date.getHours())}-${padDatePart(date.getMinutes())}.json`;
}

async function buildAppDataExport(date = new Date()): Promise<AppDataExport> {
  const localStorageData: AppDataExport['localStorage'] = {};

  for (const key of APP_LOCAL_STORAGE_KEYS) {
    if (key === BODY_METRICS_KEY || key === BODY_HEIGHT_KEY) continue;
    const value = readLocalStorageItem(key);
    if (value !== null) {
      localStorageData[key] = value;
    }
  }

  const body = await loadBodyData();
  return { version: 3, exportedAt: date.toISOString(), localStorage: localStorageData, body: body ?? { entries: [], height: '', age: '' } };
}

export async function serializeCurrentAppDataExport() {
  return JSON.stringify(await buildAppDataExport(), null, 2);
}
