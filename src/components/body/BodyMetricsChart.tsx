import { useEffect, useMemo, useState } from 'react';
import type { Messages } from '../../i18n';
import { parseBodyMetricNumber, type BodyMetricEntry } from '../../body/bodyMetrics';
import { CHART_WIDTH, CHART_HEIGHT, CHART_PADDING_X, CHART_PADDING_Y, getSeriesBounds, scalePoint, buildSeriesSegments, buildPathData, getPointX, sampleChartEntries, closestChartDot, type ChartEntry, type ChartDot } from './chartGeometry';

const parseBodyMetricDate = (value: string) => {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

type Props = {
  entries: BodyMetricEntry[];
  messages: Messages;
  numberFormatter: Intl.NumberFormat;
  dateFormatter: Intl.DateTimeFormat;
  showBodyFat: boolean;
  chartPopulationKey: number;
};

export function BodyMetricsChart({ entries: filteredEntries, messages, numberFormatter, dateFormatter, showBodyFat, chartPopulationKey }: Props) {
  const [isChartPopulationActive, setIsChartPopulationActive] = useState(false);
  const [selectedChartEntryId, setSelectedChartEntryId] = useState<string | null>(null);
  const [hoverChartEntryId, setHoverChartEntryId] = useState<string | null>(null);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsChartPopulationActive(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const chartEntries = useMemo<ChartEntry[]>(
    () =>
      filteredEntries
        .map((entry) => {
          const date = parseBodyMetricDate(entry.date);
          const weight = parseBodyMetricNumber(entry.weightKg);
          const bodyFat = parseBodyMetricNumber(entry.bodyFatPercent);

          if (!date) {
            return null;
          }

          return {
            id: entry.id,
            date,
            weight: Number.isFinite(weight) && weight > 0 ? weight : null,
            bodyFat: Number.isFinite(bodyFat) && bodyFat >= 0 ? bodyFat : null,
          };
        })
        .filter((entry): entry is ChartEntry => Boolean(entry))
        .sort((left, right) => left.date.getTime() - right.date.getTime()),
    [filteredEntries],
  );

  useEffect(() => {
    const hasSelectedEntry = selectedChartEntryId ? chartEntries.some((entry) => entry.id === selectedChartEntryId) : false;
    const hasHoveredEntry = hoverChartEntryId ? chartEntries.some((entry) => entry.id === hoverChartEntryId) : false;

    if (!hasSelectedEntry) {
      setSelectedChartEntryId(null);
    }

    if (!hasHoveredEntry) {
      setHoverChartEntryId(null);
    }
  }, [chartEntries, hoverChartEntryId, selectedChartEntryId]);

  const latestChartEntry = chartEntries[chartEntries.length - 1] ?? null;
  const displayChartEntries = useMemo(() => sampleChartEntries(chartEntries), [chartEntries]);
  const weightBounds = useMemo(
    () =>
      getSeriesBounds(displayChartEntries.map((entry) => entry.weight).filter((value): value is number => value != null)),
    [displayChartEntries],
  );
  const bodyFatBounds = useMemo(
    () =>
      getSeriesBounds(displayChartEntries.map((entry) => entry.bodyFat).filter((value): value is number => value != null)),
    [displayChartEntries],
  );

  const weightSegments = useMemo(
    () => buildSeriesSegments(displayChartEntries, (entry) => entry.weight, weightBounds.min, weightBounds.max),
    [displayChartEntries, weightBounds],
  );
  const bodyFatSegments = useMemo(
    () => buildSeriesSegments(displayChartEntries, (entry) => entry.bodyFat, bodyFatBounds.min, bodyFatBounds.max),
    [bodyFatBounds, displayChartEntries],
  );

  const chartDots = useMemo<ChartDot[]>(() => {
    if (displayChartEntries.length === 0) {
      return [];
    }

    return displayChartEntries.flatMap((entry) => {
      const x = getPointX(entry.date, displayChartEntries);
      const left = (x / CHART_WIDTH) * 100;
      const dots: ChartDot[] = [];

      if (entry.weight != null) {
        const point = scalePoint(x, entry.weight, weightBounds.min, weightBounds.max);
        dots.push({
          id: `weight-${entry.id}`,
          entryId: entry.id,
          kind: 'weight',
          left,
          top: (point.y / CHART_HEIGHT) * 100,
          label: `${messages.weightLabel} ${numberFormatter.format(entry.weight)} kg`,
        });
      }

      if (showBodyFat && entry.bodyFat != null) {
        const point = scalePoint(x, entry.bodyFat, bodyFatBounds.min, bodyFatBounds.max);
        dots.push({
          id: `body-fat-${entry.id}`,
          entryId: entry.id,
          kind: 'bodyFat',
          left,
          top: (point.y / CHART_HEIGHT) * 100,
          label: `${messages.bodyMetricsBodyFatLabel} ${numberFormatter.format(entry.bodyFat)}%`,
        });
      }

      return dots;
    });
  }, [bodyFatBounds, displayChartEntries, messages.bodyMetricsBodyFatLabel, messages.weightLabel, numberFormatter, showBodyFat, weightBounds]);

  const activeChartEntryId = hoverChartEntryId ?? selectedChartEntryId;
  const activeChartEntry = activeChartEntryId ? chartEntries.find((entry) => entry.id === activeChartEntryId) ?? null : null;

  return (
    <>
      <div className="body-metrics-chart-frame">
        <svg
          key={`chart-svg-${chartPopulationKey}`}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className={`body-metrics-chart ${isChartPopulationActive ? 'is-populating' : ''}`}
          role="img"
          aria-label={messages.bodyMetricsGraphLabel}
        >
          <defs>
            <linearGradient id="body-metrics-weight-stroke" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#14b8a6" />
            </linearGradient>
            <linearGradient id="body-metrics-body-fat-stroke" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#fb7185" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width={CHART_WIDTH} height={CHART_HEIGHT} rx="20" fill="rgba(15, 23, 42, 0.38)" />

          {[0.25, 0.5, 0.75].map((ratio) => (
            <line
              key={ratio}
              className={`body-metrics-grid-line body-metrics-grid-line-${ratio * 100}`}
              x1={CHART_PADDING_X}
              x2={CHART_WIDTH - CHART_PADDING_X}
              y1={CHART_PADDING_Y + (CHART_HEIGHT - CHART_PADDING_Y * 2) * ratio}
              y2={CHART_PADDING_Y + (CHART_HEIGHT - CHART_PADDING_Y * 2) * ratio}
              stroke="rgba(255, 255, 255, 0.08)"
              strokeDasharray="4 6"
            />
          ))}

          {weightSegments.map((segment, segmentIndex) => (
            <g key={`weight-${segmentIndex}`}>
              <path
                className="body-metrics-series-path"
                pathLength={1}
                d={buildPathData(segment)}
                fill="none"
                stroke="url(#body-metrics-weight-stroke)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {segment.map((point, pointIndex) => (
                <circle
                  key={`weight-point-${segmentIndex}-${pointIndex}`}
                  cx={point.x}
                  cy={point.y}
                  r="3.5"
                  className="body-metrics-series-point"
                  fill="#7dd3fc"
                  stroke="#0f172a"
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}

          {showBodyFat
            ? bodyFatSegments.map((segment, segmentIndex) => (
                <g key={`body-fat-${segmentIndex}`}>
                  <path
                    className="body-metrics-series-path body-metrics-series-path-body-fat"
                    pathLength={1}
                    d={buildPathData(segment)}
                    fill="none"
                    stroke="url(#body-metrics-body-fat-stroke)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="7 5"
                  />
                  {segment.map((point, pointIndex) => (
                    <circle
                      key={`body-fat-point-${segmentIndex}-${pointIndex}`}
                      cx={point.x}
                      cy={point.y}
                      r="3.2"
                      className="body-metrics-series-point body-metrics-series-point-body-fat"
                      fill="#fde68a"
                      stroke="#0f172a"
                      strokeWidth="2"
                    />
                  ))}
                </g>
              ))
            : null}
        </svg>

        <div key={`chart-points-${chartPopulationKey}`} className="body-metrics-chart-points">
          {chartDots.map((dot) => (
            <button
              key={dot.id}
              type="button"
              className={`body-metrics-chart-point ${dot.kind} ${activeChartEntryId === dot.entryId ? 'is-active' : ''}`}
              style={{ left: `${dot.left}%`, top: `${dot.top}%` }}
              onClick={(event) => {
                const rect = event.currentTarget.parentElement!.getBoundingClientRect();
                const selected = event.detail === 0 ? dot : closestChartDot(chartDots, event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
                setHoverChartEntryId(null);
                setSelectedChartEntryId(selected.entryId);
              }}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'touch') setHoverChartEntryId(dot.entryId);
              }}
              onPointerLeave={() => setHoverChartEntryId((current) => (current === dot.entryId ? null : current))}
              onFocus={() => setHoverChartEntryId(dot.entryId)}
              onBlur={() => setHoverChartEntryId((current) => (current === dot.entryId ? null : current))}
              aria-pressed={activeChartEntryId === dot.entryId}
              aria-label={dot.label}
              title={dot.label}
            >
              <span className="body-metrics-chart-point-core" />
            </button>
          ))}
        </div>

        {chartEntries.length === 0 ? (
          <div className="body-metrics-chart-empty-overlay">
            <p>{messages.bodyMetricsChartEmptyLabel}</p>
          </div>
        ) : null}

        {activeChartEntry ? (
          <div className="body-metrics-chart-detail" aria-live="polite">
            <p className="body-metrics-chart-detail-kicker">{dateFormatter.format(activeChartEntry.date)}</p>
            <div className="body-metrics-chart-detail-list">
              <div className="body-metrics-chart-detail-row">
                <span>{messages.weightLabel}</span>
                <strong>{activeChartEntry.weight != null ? `${numberFormatter.format(activeChartEntry.weight)} kg` : '—'}</strong>
              </div>
              {activeChartEntry.bodyFat != null ? (
                <div className="body-metrics-chart-detail-row">
                  <span>{messages.bodyMetricsBodyFatLabel}</span>
                  <strong>{`${numberFormatter.format(activeChartEntry.bodyFat)}%`}</strong>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="body-metrics-chart-legend">
        <div className="body-metrics-chart-pill">
          <span className="body-metrics-chart-swatch is-weight" aria-hidden="true" />
          <span>{messages.weightLabel}</span>
          <strong>{latestChartEntry?.weight != null ? `${numberFormatter.format(latestChartEntry.weight)} kg` : '—'}</strong>
        </div>
        {showBodyFat ? (
          <div className="body-metrics-chart-pill">
            <span className="body-metrics-chart-swatch is-body-fat" aria-hidden="true" />
            <span>{messages.bodyMetricsBodyFatLabel}</span>
            <strong>{latestChartEntry?.bodyFat != null ? `${numberFormatter.format(latestChartEntry.bodyFat)}%` : '—'}</strong>
          </div>
        ) : null}
      </div>

    </>
  );

}
