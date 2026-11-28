import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Messages } from '../../i18n';
import { useBodyData } from '../../hooks/useBodyData';
import {
  calculateBodyMetricBmi,
  createBodyMetricDraft,
  parseBodyMetricNumber,
  sortBodyMetricEntries,
  type BodyMetricDraft,
  type BodyMetricEntry,
} from '../../body/bodyMetrics';
import { CogIcon } from '../shared/icons';
import { BodyMetricsChart } from './BodyMetricsChart';
import { BodySheet, useBodySheetFocus } from './BodySheet';

type BodyScreenProps = {
  messages: Messages;
  locale: string;
};

type BodyMetricsRange = '1m' | '3m' | '6m' | '1y';

type BodyMetricsRangeLabelKey =
  | 'bodyMetricsRange1MonthLabel'
  | 'bodyMetricsRange3MonthsLabel'
  | 'bodyMetricsRange6MonthsLabel'
  | 'bodyMetricsRange1YearLabel';

const RECENT_INITIAL_LIMIT = 10;
const RECENT_PAGE_SIZE = 10;
const RANGE_OPTIONS: Array<{ id: BodyMetricsRange; labelKey: BodyMetricsRangeLabelKey }> = [
  { id: '1m', labelKey: 'bodyMetricsRange1MonthLabel' },
  { id: '3m', labelKey: 'bodyMetricsRange3MonthsLabel' },
  { id: '6m', labelKey: 'bodyMetricsRange6MonthsLabel' },
  { id: '1y', labelKey: 'bodyMetricsRange1YearLabel' },
];

const parseBodyMetricDate = (value: string) => {
  const parsed = new Date(`${value}T12:00:00`);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDateForDisplay = (formatter: Intl.DateTimeFormat, value: string) => {
  const parsed = parseBodyMetricDate(value);

  return parsed ? formatter.format(parsed) : value;
};

const isEntryReady = (draft: BodyMetricDraft) => {
  const weight = parseBodyMetricNumber(draft.weightKg);

  return Boolean(draft.date.trim()) && Number.isFinite(weight) && weight > 0;
};

const getMonthKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const getMonthDate = (monthKey: string) => {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1, 12);
};

const shiftMonth = (monthKey: string, offset: number) => {
  const next = getMonthDate(monthKey);
  next.setMonth(next.getMonth() + offset);
  return getMonthKey(next);
};

const getRangeMonths = (range: BodyMetricsRange) => {
  if (range === '1y') return 12;
  if (range === '6m') return 6;
  if (range === '3m') return 3;
  return 1;
};

const getRangeBounds = (anchorMonth: string, range: BodyMetricsRange, currentMonth: string) => {
  const start = getMonthDate(shiftMonth(anchorMonth, -(getRangeMonths(range) - 1)));
  const anchorDate = getMonthDate(anchorMonth);
  const now = new Date();
  const end = anchorMonth === currentMonth
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    : new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 23, 59, 59, 999);

  return { start, end };
};

const buildRangeLabel = (messages: Messages, range: BodyMetricsRange) => {
  const option = RANGE_OPTIONS.find((item) => item.id === range);

  return option ? messages[option.labelKey] : messages.bodyMetricsRange1MonthLabel;
};

export function BodyScreen({ messages, locale }: BodyScreenProps) {
  const { entries, height: bodyHeight, age: bodyAge, ready, error: bodyDataError, retry, setEntries, setProfile } = useBodyData();
  const [writeError, setWriteError] = useState(false);
  const [writePending, setWritePending] = useState(false);
  const writePendingRef = useRef(false);
  const [draft, setDraft] = useState<BodyMetricDraft>(() => createBodyMetricDraft());
  const [profileDraft, setProfileDraft] = useState({ height: '', age: '' });
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [recentOpen, setRecentOpen] = useState(false);
  const [recentLimit, setRecentLimit] = useState(RECENT_INITIAL_LIMIT);
  const [range, setRange] = useState<BodyMetricsRange>('1m');
  const [anchorMonth, setAnchorMonth] = useState(() => getMonthKey());
  const [chartPopulationKey, setChartPopulationKey] = useState(0);
  const [showBodyFat, setShowBodyFat] = useState(false);
  const [isMeasurementSheetOpen, setIsMeasurementSheetOpen] = useState(false);
  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);
  const measurementSheetRef = useRef<HTMLElement | null>(null);
  const measurementTriggerRef = useRef<HTMLButtonElement | null>(null);
  const profileDraftInitializedRef = useRef(false);


  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );
  const dateFormatter = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale]);

  const selectedHeight = bodyHeight.trim();
  const currentMonth = getMonthKey();
  const anchorMonthLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(getMonthDate(anchorMonth)),
    [anchorMonth, locale],
  );
  const primaryButtonLabel = editingEntryId ? messages.bodyMetricsUpdateLabel : messages.bodyMetricsSaveLabel;
  const canSave = isEntryReady(draft);
  const isAnySheetOpen = isMeasurementSheetOpen || isProfileSheetOpen;

  const formatPercent = (value: string) => {
    const parsed = parseBodyMetricNumber(value);

    if (!Number.isFinite(parsed)) {
      return '—';
    }

    return `${numberFormatter.format(parsed)}%`;
  };

  const formatBmi = (weightKg: string) => {
    if (!selectedHeight) {
      return '—';
    }

    const bmi = calculateBodyMetricBmi(weightKg, selectedHeight);

    return bmi == null ? '—' : numberFormatter.format(bmi);
  };

  const resetDraft = () => {
    setDraft(createBodyMetricDraft());
    setEditingEntryId(null);
  };

  const discardMeasurementDraft = () => {
    resetDraft();
    setIsMeasurementSheetOpen(false);
  };

  const dismissMeasurementSheet = () => {
    if (writePendingRef.current) return;
    setIsMeasurementSheetOpen(false);
  };

  const dismissProfileSheet = () => {
    if (writePendingRef.current) return;
    setIsProfileSheetOpen(false);
  };

  useBodySheetFocus(isAnySheetOpen, measurementSheetRef, measurementTriggerRef, dismissMeasurementSheet, dismissProfileSheet);

  useEffect(() => {
    setRecentLimit(RECENT_INITIAL_LIMIT);
  }, [anchorMonth, range]);

  const openProfileSheet = (trigger: HTMLButtonElement) => {
    setWriteError(false);
    measurementTriggerRef.current = trigger;
    if (!profileDraftInitializedRef.current) {
      setProfileDraft({ height: selectedHeight, age: bodyAge.trim() });
      profileDraftInitializedRef.current = true;
    }
    setIsProfileSheetOpen(true);
  };

  const discardProfileDraft = () => {
    setProfileDraft({ height: selectedHeight, age: bodyAge.trim() });
    profileDraftInitializedRef.current = false;
    setIsProfileSheetOpen(false);
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (writePendingRef.current) return;
    writePendingRef.current = true;
    setWritePending(true);
    setWriteError(false);
    try {
      await setProfile({ height: profileDraft.height.trim(), age: profileDraft.age.trim() });
      profileDraftInitializedRef.current = false;
      setIsProfileSheetOpen(false);
    } catch {
      setWriteError(true);
    } finally {
      writePendingRef.current = false;
      setWritePending(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSave || writePendingRef.current) {
      return;
    }

    const nextEntry: BodyMetricEntry = {
      id: editingEntryId ?? `body-metric-${Date.now()}`,
      date: draft.date.trim(),
      weightKg: draft.weightKg.trim(),
      bodyFatPercent: draft.bodyFatPercent.trim(),
    };

    writePendingRef.current = true;
    setWritePending(true);
    setWriteError(false);
    try {
      await setEntries((current) => {
        if (editingEntryId !== null && !current.some((entry) => entry.id === editingEntryId)) {
          return current;
        }
        const remaining = current.filter((entry) => entry.id !== editingEntryId && entry.date !== nextEntry.date);
        return sortBodyMetricEntries([nextEntry, ...remaining]);
      });
      discardMeasurementDraft();
      setChartPopulationKey((current) => current + 1);
    } catch {
      setWriteError(true);
    } finally {
      writePendingRef.current = false;
      setWritePending(false);
    }
  };

  const beginEdit = (entry: BodyMetricEntry, trigger: HTMLButtonElement) => {
    setWriteError(false);
    measurementTriggerRef.current = trigger;
    setEditingEntryId(entry.id);
    setDraft({
      date: entry.date,
      weightKg: entry.weightKg,
      bodyFatPercent: entry.bodyFatPercent,
    });
    setIsMeasurementSheetOpen(true);
  };

  const removeEntry = async (entryId: string) => {
    if (writePendingRef.current) return;
    writePendingRef.current = true;
    setWritePending(true);
    setWriteError(false);
    try {
      await setEntries((current) => sortBodyMetricEntries(current.filter((entry) => entry.id !== entryId)));
      if (editingEntryId === entryId) resetDraft();
    } catch {
      setWriteError(true);
    } finally {
      writePendingRef.current = false;
      setWritePending(false);
    }
  };

  const toggleRecentEntries = () => {
    if (recentOpen) {
      setRecentLimit(RECENT_INITIAL_LIMIT);
    }

    setRecentOpen((current) => !current);
  };

  const filteredEntries = useMemo(() => {
    const { start, end } = getRangeBounds(anchorMonth, range, currentMonth);

    return entries
      .filter((entry) => {
        const date = parseBodyMetricDate(entry.date);
        return Boolean(date && date >= start && date <= end);
      });
  }, [anchorMonth, currentMonth, entries, range]);

  const latestEntry = filteredEntries[0] ?? null;

  const visibleRecentEntries = useMemo(
    () => filteredEntries.slice(0, recentLimit),
    [filteredEntries, recentLimit],
  );
  const hasMoreRecentEntries = recentLimit < filteredEntries.length;
  const canGoNextMonth = anchorMonth < currentMonth;

  const moveAnchorMonth = (offset: number) => {
    const next = shiftMonth(anchorMonth, offset);

    if ((offset > 0 && next > currentMonth) || next === anchorMonth) {
      return;
    }

    setAnchorMonth(next);
    setChartPopulationKey((current) => current + 1);
  };

  const selectRange = (nextRange: BodyMetricsRange) => {
    if (nextRange === range) {
      return;
    }

    setRange(nextRange);
    setChartPopulationKey((current) => current + 1);
  };

  if (!ready || bodyDataError) return (
    <section className="panel body-panel view-stage" aria-live="polite">
      <div className="body-metrics-card body-data-status">
        <p>{bodyDataError ? messages.bodyLoadError : messages.bodyLoading}</p>
        {bodyDataError ? <button type="button" className="body-metrics-save-button" onClick={retry}>{messages.retryLabel}</button> : null}
      </div>
    </section>
  );

  return (
    <section className="panel body-panel view-stage">
      <div className="headline mode-headline">
          <div className="mode-header-copy">
            <p className="screen-hero-kicker">{messages.bodyTabLabel}</p>
            <h1>{messages.bodyTitleLabel}</h1>
          </div>
      </div>

      <div className="body-metrics-stack">
        {writeError && !isAnySheetOpen ? <p className="body-data-error" role="alert">{messages.bodyWriteError}</p> : null}
        <div className="body-metrics-top">
        <section className="body-metrics-card body-metrics-chart-card">
          <div className="body-metrics-card-head">
            <div>
              <p className="body-metrics-kicker">{messages.bodyMetricsGraphLabel}</p>
            </div>
            <div className="body-metrics-chart-controls">
              <div className="body-metrics-month-nav" aria-label={messages.bodyMetricsMonthNavigationLabel}>
                  <button
                    type="button"
                    className="body-metrics-month-button"
                    onClick={() => moveAnchorMonth(-1)}
                    aria-label={messages.bodyMetricsPreviousMonthLabel}
                    title={messages.bodyMetricsPreviousMonthLabel}
                  >
                    <span className="body-metrics-month-icon body-metrics-month-icon-previous" aria-hidden="true" />
                  </button>
                  <span className="body-metrics-month-anchor" aria-live="polite">{anchorMonthLabel}</span>
                  <button
                    type="button"
                    className="body-metrics-month-button"
                    onClick={() => moveAnchorMonth(1)}
                    disabled={!canGoNextMonth}
                    aria-label={messages.bodyMetricsNextMonthLabel}
                    title={messages.bodyMetricsNextMonthLabel}
                  >
                    <span className="body-metrics-month-icon body-metrics-month-icon-next" aria-hidden="true" />
                  </button>
              </div>
              <div className="body-metrics-range-grid">
                  {RANGE_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`body-metrics-range-button ${range === option.id ? 'is-active' : ''}`}
                      onClick={() => selectRange(option.id)}
                      aria-pressed={range === option.id}
                    >
                      {messages[option.labelKey]}
                    </button>
                  ))}
              </div>
              <button
                type="button"
                className={`sound-switch body-metrics-series-toggle ${showBodyFat ? 'is-on' : ''}`}
                onClick={() => setShowBodyFat((current) => !current)}
                aria-pressed={showBodyFat}
                aria-label={messages.bodyMetricsBodyFatToggleLabel}
              >
                <span className="sound-switch-track">
                  <span className="sound-switch-thumb" />
                </span>
                <span className="body-metrics-series-toggle-label">{messages.bodyMetricsBodyFatToggleLabel}</span>
                <span className="body-metrics-series-state">{showBodyFat ? messages.onLabel : messages.offLabel}</span>
              </button>
            </div>
          </div>

          <BodyMetricsChart entries={filteredEntries} messages={messages} numberFormatter={numberFormatter} dateFormatter={dateFormatter} showBodyFat={showBodyFat} chartPopulationKey={chartPopulationKey} />
        </section>

        <section className="body-metrics-card body-metrics-form-card">
          <button
            ref={measurementTriggerRef}
            type="button"
            className="body-metrics-add-button"
            disabled={writePending}
            onClick={(event) => {
              setWriteError(false);
              measurementTriggerRef.current = event.currentTarget;
              setIsMeasurementSheetOpen(true);
            }}
          >
            <span aria-hidden="true">+</span>
            <span>{messages.bodyMetricsAddLabel}</span>
          </button>
        </section>

        </div>

        <button
          type="button"
          className="body-metrics-card body-metrics-current-card body-metrics-stats-card"
          disabled={writePending}
          onClick={(event) => openProfileSheet(event.currentTarget)}
          aria-label={messages.bodyMetricsStatsLabel}
        >
          <div className="body-metrics-stats-head">
            <p className="body-metrics-kicker">{messages.bodyMetricsStatsLabel}</p>
            <span className="body-metrics-stats-edit">{messages.editLabel}</span>
          </div>
          <div className="body-metrics-summary-list body-metrics-stats-list">
            <div className="body-metrics-summary-row">
              <span>{messages.weightLabel}</span>
              <strong>{latestEntry?.weightKg ? `${numberFormatter.format(parseBodyMetricNumber(latestEntry.weightKg))} kg` : '—'}</strong>
            </div>
            <div className="body-metrics-summary-row">
              <span>{messages.bodyMetricsBodyFatLabel}</span>
              <strong>{latestEntry?.bodyFatPercent ? formatPercent(latestEntry.bodyFatPercent) : '—'}</strong>
            </div>
            <div className="body-metrics-summary-row">
              <span>{messages.bodyMetricsBmiLabel}</span>
              <strong>{formatBmi(latestEntry?.weightKg ?? '')}</strong>
            </div>
            <div className="body-metrics-summary-row">
              <span>{messages.bodyMetricsHeightLabel}</span>
              <strong>{selectedHeight ? `${numberFormatter.format(parseBodyMetricNumber(selectedHeight))} cm` : '—'}</strong>
            </div>
            <div className="body-metrics-summary-row">
              <span>{messages.bodyMetricsAgeLabel}</span>
              <strong>{bodyAge.trim() || '—'}</strong>
            </div>
          </div>
        </button>

        <section className="body-metrics-card body-metrics-recent-card">
          <button
            type="button"
            className="body-metrics-recent-toggle"
            onClick={toggleRecentEntries}
            aria-expanded={recentOpen}
            aria-controls="body-recent-list"
          >
            <span className="body-metrics-kicker">
              {messages.bodyMetricsRecentLabel} · {filteredEntries.length}
            </span>
            <span className="body-metrics-recent-toggle-state">{recentOpen ? messages.collapseLabel : messages.expandLabel}</span>
          </button>

          {recentOpen ? (
            <>
              {visibleRecentEntries.length > 0 ? (
                <div id="body-recent-list" className="body-metrics-entry-list">
                  {visibleRecentEntries.map((entry, index) => {
                    const bmi = calculateBodyMetricBmi(entry.weightKg, selectedHeight);
                    const details = [
                      `${numberFormatter.format(parseBodyMetricNumber(entry.weightKg))} kg`,
                      entry.bodyFatPercent ? formatPercent(entry.bodyFatPercent) : null,
                      `BMI ${bmi == null ? '—' : numberFormatter.format(bmi)}`,
                    ].filter((value): value is string => Boolean(value));

                    return (
                      <article key={entry.id} className={`body-metrics-entry ${index === 0 ? 'is-current' : ''}`}>
                        <div className="body-metrics-entry-copy">
                          <strong>{formatDateForDisplay(dateFormatter, entry.date)}</strong>
                          <span>{details.join(' · ')}</span>
                        </div>

                        <div className="body-metrics-entry-actions">
                          <button type="button" className="body-metrics-edit-button" disabled={writePending} onClick={(event) => beginEdit(entry, event.currentTarget)}>
                            <CogIcon />
                            <span>{messages.editLabel}</span>
                          </button>
                          <button
                            type="button"
                            className="body-metrics-remove-button"
                            disabled={writePending}
                            onClick={() => void removeEntry(entry.id)}
                          >
                            {messages.bodyMetricsRemoveLabel}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="body-metrics-empty" id="body-recent-list">
                  {messages.bodyMetricsEmptyLabel}
                </p>
              )}

              {hasMoreRecentEntries ? (
                <button
                  type="button"
                  className="body-metrics-load-more-button"
                  onClick={() => setRecentLimit((current) => Math.min(current + RECENT_PAGE_SIZE, filteredEntries.length))}
                >
                  {messages.bodyMetricsLoadMoreLabel}
                </button>
              ) : null}
            </>
          ) : null}
        </section>

      </div>

      {isMeasurementSheetOpen ? (
        <BodySheet ref={measurementSheetRef} labelledBy="body-metrics-sheet-title">
            <div className="body-metrics-sheet-head">
              <div>
                <p className="body-metrics-kicker">{editingEntryId ? messages.bodyMetricsUpdateLabel : messages.bodyMetricsSaveLabel}</p>
                <h2 id="body-metrics-sheet-title">{editingEntryId ? messages.bodyMetricsUpdateLabel : messages.bodyMetricsAddLabel}</h2>
              </div>
              <button type="button" className="body-metrics-sheet-close" onClick={dismissMeasurementSheet} disabled={writePending} aria-label={messages.cancelLabel}>
                ×
              </button>
            </div>
            <form className="body-metrics-form" onSubmit={(event) => void handleSubmit(event)}>
              <label className="editor-label body-metrics-field">
                <span>{messages.bodyMetricsDateLabel}</span>
                <input
                  type="date"
                  disabled={writePending}
                  value={draft.date}
                  onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                  required
                />
                <p className="body-metrics-field-hint">{messages.bodyMetricsDateHint}</p>
              </label>

              <label className="editor-label body-metrics-field">
                <span>{messages.weightLabel}</span>
                <input
                  type="number"
                  disabled={writePending}
                  inputMode="decimal"
                  min="0.1"
                  step="0.1"
                  value={draft.weightKg}
                  onChange={(event) => setDraft((current) => ({ ...current, weightKg: event.target.value }))}
                  placeholder="0.0"
                  required
                />
              </label>

              <label className="editor-label body-metrics-field">
                <span>{messages.bodyMetricsBodyFatLabel}</span>
                <input
                  type="number"
                  disabled={writePending}
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.1"
                  value={draft.bodyFatPercent}
                  onChange={(event) => setDraft((current) => ({ ...current, bodyFatPercent: event.target.value }))}
                  placeholder="%"
                />
              </label>

              {writeError ? <p className="body-data-error" role="alert">{messages.bodyWriteError}</p> : null}
              <div className="body-metrics-actions">
                <button type="submit" className="body-metrics-save-button" disabled={!canSave || writePending}>
                  {primaryButtonLabel}
                </button>
                <button type="button" className="body-metrics-cancel-button" disabled={writePending} onClick={discardMeasurementDraft}>
                  {messages.cancelLabel}
                </button>
              </div>
            </form>
        </BodySheet>
      ) : null}

      {isProfileSheetOpen ? (
        <BodySheet ref={measurementSheetRef} labelledBy="body-metrics-profile-sheet-title" profile>
            <div className="body-metrics-sheet-head">
              <div>
                <p className="body-metrics-kicker">{messages.editLabel}</p>
                <h2 id="body-metrics-profile-sheet-title">{messages.bodyMetricsStatsLabel}</h2>
              </div>
              <button type="button" className="body-metrics-sheet-close" onClick={dismissProfileSheet} disabled={writePending} aria-label={messages.cancelLabel}>
                ×
              </button>
            </div>
            <form className="body-metrics-form" onSubmit={(event) => void saveProfile(event)}>
              <label className="editor-label body-metrics-field">
                <span>{messages.bodyMetricsHeightLabel}</span>
                <input
                  type="number"
                  disabled={writePending}
                  inputMode="decimal"
                  min="1"
                  step="0.1"
                  value={profileDraft.height}
                  onChange={(event) => setProfileDraft((current) => ({ ...current, height: event.target.value }))}
                  placeholder="cm"
                />
              </label>

              <label className="editor-label body-metrics-field">
                <span>{messages.bodyMetricsAgeLabel}</span>
                <input
                  type="number"
                  disabled={writePending}
                  inputMode="numeric"
                  min="1"
                  max="120"
                  step="1"
                  value={profileDraft.age}
                  onChange={(event) => setProfileDraft((current) => ({ ...current, age: event.target.value }))}
                  placeholder="—"
                />
              </label>

              {writeError ? <p className="body-data-error" role="alert">{messages.bodyWriteError}</p> : null}
              <div className="body-metrics-actions">
                <button type="submit" className="body-metrics-save-button" disabled={writePending}>
                  {messages.bodyMetricsSaveLabel}
                </button>
                <button type="button" className="body-metrics-cancel-button" disabled={writePending} onClick={discardProfileDraft}>
                  {messages.cancelLabel}
                </button>
              </div>
            </form>
        </BodySheet>
      ) : null}
    </section>
  );
}
