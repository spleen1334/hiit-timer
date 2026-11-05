import { readLocalStorageItem, removeLocalStorageItem, writeLocalStorageItem } from './localStorage';
import { APP_LOCAL_STORAGE_KEYS, BODY_HEIGHT_KEY, BODY_METRICS_KEY, type AppLocalStorageKey, isAppLocalStorageKey } from './storageKeys';
import { isLocale } from '../i18n';
import { parseTrainingProgramImport } from '../plan/importExport';

const TYPE = 'pulse-trainer-plan-timer';
const keys = APP_LOCAL_STORAGE_KEYS.filter((key) => key !== BODY_HEIGHT_KEY && key !== BODY_METRICS_KEY) as AppLocalStorageKey[];
type Payload = { type: typeof TYPE; version: 1; localStorage: Partial<Record<AppLocalStorageKey, string>> };

export async function buildPlanTimerDataExport(): Promise<Payload> {
  const localStorage: Payload['localStorage'] = {};
  for (const key of keys) { const value = readLocalStorageItem(key); if (value !== null) localStorage[key] = value; }
  return { type: TYPE, version: 1, localStorage };
}

export async function serializePlanTimerDataExport() { return JSON.stringify(await buildPlanTimerDataExport(), null, 2); }
export async function downloadPlanTimerDataExport() {
  const blob = new Blob([await serializePlanTimerDataExport()], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'pulse-trainer-plan-timer.json'; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}
export type PreparedPlanTimerImport = Readonly<{ count: number; replacedKeys: readonly AppLocalStorageKey[]; removedKeys: readonly AppLocalStorageKey[] }>;
const preparedImports = new WeakMap<PreparedPlanTimerImport, Payload['localStorage']>();

const validateValue = (key: string, value: string) => {
  const invalid = () => { throw new Error(`Invalid plan and timer value: ${key}.`); };
  switch (key) {
    case 'pulse-hiit-settings': {
      const settings = JSON.parse(value);
      if (!settings || typeof settings !== 'object' || Array.isArray(settings)) invalid();
      for (const [name, min, max] of [['activeSeconds', 1, 120], ['restSeconds', 1, 120], ['rounds', 1, 20], ['initialDelay', 0, 60]] as const) {
        const number = settings[name];
        if (!Number.isInteger(number) || number < min || number > max) invalid();
      }
      if (typeof settings.soundEnabled !== 'boolean') invalid();
      break;
    }
    case 'pulse-trainer-program': parseTrainingProgramImport(value); break;
    case 'pulse-trainer-plan-section-visibility': {
      const visibility = JSON.parse(value);
      if (!visibility || typeof visibility !== 'object' || Array.isArray(visibility)
        || Object.entries(visibility).some(([name, visible]) => !['warmup', 'workout', 'cardio', 'cooldown', 'notes'].includes(name) || typeof visible !== 'boolean')) invalid();
      break;
    }
    case 'pulse-hiit-locale': if (!isLocale(value)) invalid(); break;
    case 'pulse-trainer-timer-tool': if (!['hiit', 'stopwatch'].includes(value)) invalid(); break;
    case 'pulse-hiit-stats-panel-open': if (!['true', 'false'].includes(value)) invalid(); break;
    case 'pulse-trainer-app-view': if (!['timer', 'plan', 'body'].includes(value)) invalid(); break;
  }
};

export function preparePlanTimerImport(rawJson: string): PreparedPlanTimerImport {
  const parsed = JSON.parse(rawJson) as Partial<Payload>;
  if (!parsed || parsed.type !== TYPE || parsed.version !== 1 || !parsed.localStorage || typeof parsed.localStorage !== 'object' || Array.isArray(parsed.localStorage)) throw new Error('Invalid plan and timer export.');
  const data = parsed.localStorage as Record<string, unknown>;
  for (const [key, value] of Object.entries(data)) if (!isAppLocalStorageKey(key) || keys.indexOf(key as AppLocalStorageKey) < 0 || typeof value !== 'string') throw new Error('Invalid plan and timer export.');
  for (const [key, value] of Object.entries(data)) {
    validateValue(key, value as string);
    // Persisted state expects a direct program, not the standalone export wrapper.
    if (key === 'pulse-trainer-program') data[key] = JSON.stringify(parseTrainingProgramImport(value as string));
  }
  const replacedKeys = keys.filter((key) => Object.prototype.hasOwnProperty.call(data, key));
  const prepared = Object.freeze({ count: replacedKeys.length, replacedKeys: Object.freeze(replacedKeys), removedKeys: Object.freeze(keys.filter((key) => !replacedKeys.includes(key))) });
  preparedImports.set(prepared, { ...data } as Payload['localStorage']);
  return prepared;
}

export async function commitPlanTimerImport(prepared: PreparedPlanTimerImport) {
  const data = preparedImports.get(prepared);
  if (!data) throw new Error('Invalid prepared plan and timer import.');
  if (!globalThis.localStorage) throw new Error('Local storage is unavailable.');
  const before = keys.map((key) => [key, readLocalStorageItem(key)] as const);
  try {
    for (const key of keys) { if (Object.prototype.hasOwnProperty.call(data, key)) writeLocalStorageItem(key, data[key]!); else removeLocalStorageItem(key); }
  } catch (error) {
    const failures: unknown[] = [];
    for (const [key, value] of before) {
      try { if (value === null) removeLocalStorageItem(key); else writeLocalStorageItem(key, value); } catch (rollbackError) { failures.push(rollbackError); }
    }
    if (failures.length) {
      const failure = new Error('Import failed and rollback failed; stored data may be partially changed.');
      throw Object.assign(failure, { cause: error, rollbackErrors: failures });
    }
    throw error;
  }
}

export async function importPlanTimerData(rawJson: string) {
  await commitPlanTimerImport(preparePlanTimerImport(rawJson));
}
