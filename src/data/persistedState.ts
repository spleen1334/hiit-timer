import { DEFAULT_LOCALE, isLocale, type Locale } from '../i18n';
import type { AppViewMode } from '../app/types';
import { DEFAULT_PROGRAM } from '../plan/defaultProgram';
import type { SectionVisibility, TrainingProgram } from '../plan/types';
import { sanitizeTrainingProgram } from '../plan/sanitizeProgram';
import { DEFAULT_SETTINGS } from '../timer/constants';
import { readStoredBoolean, sanitizeSettings } from '../timer/math';
import type { TimerSettings, TimerToolMode } from '../timer/types';
import {
  APP_VIEW_KEY,
  PLAN_SECTION_VISIBILITY_KEY,
  STATS_PANEL_OPEN_KEY,
  TIMER_LOCALE_KEY,
  TIMER_SETTINGS_KEY,
  TIMER_TOOL_KEY,
  TRAINING_PROGRAM_KEY,
} from './storageKeys';
import { readLocalStorageItem } from './localStorage';

const serializeString = (value: string) => value;
const serializeBoolean = (value: boolean) => String(value);
const isAppViewMode = (value: string): value is AppViewMode => value === 'timer' || value === 'plan' || value === 'body';
const isTimerToolMode = (value: string): value is TimerToolMode => value === 'hiit' || value === 'stopwatch';
export const DEFAULT_SECTION_VISIBILITY: SectionVisibility = {
  warmup: true,
  workout: false,
  cardio: true,
  cooldown: true,
  notes: true,
};

export const sanitizeSectionVisibility = (value: unknown): SectionVisibility => {
  if (!value || typeof value !== 'object') {
    return DEFAULT_SECTION_VISIBILITY;
  }

  const candidate = value as Partial<SectionVisibility>;
  return {
    warmup: typeof candidate.warmup === 'boolean' ? candidate.warmup : DEFAULT_SECTION_VISIBILITY.warmup,
    workout: typeof candidate.workout === 'boolean' ? candidate.workout : DEFAULT_SECTION_VISIBILITY.workout,
    cardio: typeof candidate.cardio === 'boolean' ? candidate.cardio : DEFAULT_SECTION_VISIBILITY.cardio,
    cooldown: typeof candidate.cooldown === 'boolean' ? candidate.cooldown : DEFAULT_SECTION_VISIBILITY.cooldown,
    notes: typeof candidate.notes === 'boolean' ? candidate.notes : DEFAULT_SECTION_VISIBILITY.notes,
  };
};

export type PersistedStateSpec<T> = {
  key: string;
  fallback: () => T;
  parse: (stored: string) => T;
  serialize?: (value: T) => string;
};

export const persistedState = {
  timerSettings: {
    key: TIMER_SETTINGS_KEY,
    fallback: () => sanitizeSettings(DEFAULT_SETTINGS),
    parse: (stored: string) => sanitizeSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(stored) }),
  } satisfies PersistedStateSpec<TimerSettings>,
  timerTool: {
    key: TIMER_TOOL_KEY,
    fallback: () => 'hiit' as TimerToolMode,
    parse: (stored: string) => (isTimerToolMode(stored) ? stored : 'hiit'),
    serialize: serializeString,
  } satisfies PersistedStateSpec<TimerToolMode>,
  locale: {
    key: TIMER_LOCALE_KEY,
    fallback: () => DEFAULT_LOCALE,
    parse: (stored: string) => (isLocale(stored) ? stored : DEFAULT_LOCALE),
    serialize: serializeString,
  } satisfies PersistedStateSpec<Locale>,
  statsPanelOpen: {
    key: STATS_PANEL_OPEN_KEY,
    fallback: () => false,
    parse: (stored: string) => readStoredBoolean(stored, false),
    serialize: serializeBoolean,
  } satisfies PersistedStateSpec<boolean>,
  appView: {
    key: APP_VIEW_KEY,
    fallback: () => 'timer' as AppViewMode,
    parse: (stored: string) => (isAppViewMode(stored) ? stored : 'timer'),
    serialize: serializeString,
  } satisfies PersistedStateSpec<AppViewMode>,
  trainingProgram: {
    key: TRAINING_PROGRAM_KEY,
    fallback: () => DEFAULT_PROGRAM,
    parse: (stored: string) => sanitizeTrainingProgram(JSON.parse(stored)),
  } satisfies PersistedStateSpec<TrainingProgram>,
  planSectionVisibility: {
    key: PLAN_SECTION_VISIBILITY_KEY,
    fallback: () => DEFAULT_SECTION_VISIBILITY,
    parse: (stored: string) => sanitizeSectionVisibility(JSON.parse(stored)),
  } satisfies PersistedStateSpec<SectionVisibility>,
};
