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
};

export function BodyMetricsChart({ entries: filteredEntries, messages, numberFormatter, dateFormatter, showBodyFat }: Props) {
  const [selectedChartEntryId, setSelectedChartEntryId] = useState<string | null>(null);
  const [hoverChartEntryId, setHoverChartEntryId] = useState<string | null>(null);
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

  const displayChartEntries = useMemo(() => sampleChartEntries(chartEntries), [chartEntries]);
  const weightBounds = useMemo(
    () =>
      getSeriesBounds(displayChartEntries.map((entry) => entry.weight).filter((value): value is number => value != null)),
    [displayChartEntries],
  );
  const bodyFatBounds = useMemo(
    () =>
      getSeriesBounds(displayChartEntries.map((entry) => entry.bodyFat).filter((value): value is number => value != null), 100),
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
          label: `${dateFormatter.format(entry.date)}: ${messages.weightLabel} ${numberFormatter.format(entry.weight)} kg`,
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
          label: `${dateFormatter.format(entry.date)}: ${messages.bodyMetricsBodyFatLabel} ${numberFormatter.format(entry.bodyFat)}%`,
        });
      }

      return dots.length === 2 && dots[0].top === dots[1].top
        ? dots.map((dot) => ({ ...dot, coincident: true }))
        : dots;
    });
  }, [bodyFatBounds, dateFormatter, displayChartEntries, messages.bodyMetricsBodyFatLabel, messages.weightLabel, numberFormatter, showBodyFat, weightBounds]);

  const activeChartEntryId = hoverChartEntryId ?? selectedChartEntryId;
  const activeChartEntry = activeChartEntryId ? chartEntries.find((entry) => entry.id === activeChartEntryId) ?? null : null;
  const scales = [
    { label: messages.weightLabel, bounds: weightBounds, format: (value: number) => `${numberFormatter.format(value)} kg`, color: '#7dd3fc', x: CHART_PADDING_X - 5, anchor: 'end' as const, visible: weightSegments.length > 0 },
    { label: messages.bodyMetricsBodyFatLabel, bounds: bodyFatBounds, format: (value: number) => `${numberFormatter.format(value)}%`, color: '#fde68a', x: CHART_WIDTH - CHART_PADDING_X + 5, anchor: 'start' as const, visible: showBodyFat && bodyFatSegments.length > 0 },
  ].filter((scale) => scale.visible);

  if (scales.length === 0) {
    return <p className="body-metrics-empty">{messages.bodyMetricsChartEmptyLabel}</p>;
  }

  return (
    <>
      <div className="body-metrics-chart-legend">
        {scales.map((scale) => (
          <span key={scale.label} className={scale.anchor === 'start' ? 'is-body-fat' : undefined} style={{ color: scale.color }}>{scale.label}</span>
        ))}
      </div>
      <div className="body-metrics-chart-frame">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="body-metrics-chart"
          role="img"
          aria-label={`${messages.bodyMetricsGraphLabel}: ${scales.map(({ label, bounds, format }) => `${label} ${format(bounds.min)} – ${format(bounds.max)}`).join('; ')}`}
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

          {[0, 0.5, 1].map((ratio) => (
            <line
              key={ratio}
              x1={CHART_PADDING_X}
              x2={CHART_WIDTH - CHART_PADDING_X}
              y1={CHART_PADDING_Y + (CHART_HEIGHT - CHART_PADDING_Y * 2) * ratio}
              y2={CHART_PADDING_Y + (CHART_HEIGHT - CHART_PADDING_Y * 2) * ratio}
              stroke="rgba(255, 255, 255, 0.18)"
              strokeDasharray="4 6"
            />
          ))}
          {scales.map(({ label, bounds, format, color, x, anchor }) => (
            <g key={label} fill={color} textAnchor={anchor} dominantBaseline="middle" fontSize="13">
              <text x={x} y={CHART_PADDING_Y}>{format(bounds.max)}</text>
              <text x={x} y={CHART_HEIGHT - CHART_PADDING_Y}>{format(bounds.min)}</text>
            </g>
          ))}

          {weightSegments.map((segment, segmentIndex) => (
              <path
                key={`weight-${segmentIndex}`}
                d={buildPathData(segment)}
                fill="none"
                stroke="url(#body-metrics-weight-stroke)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
          ))}

          {showBodyFat
            ? bodyFatSegments.map((segment, segmentIndex) => (
                  <path
                    key={`body-fat-${segmentIndex}`}
                    d={buildPathData(segment)}
                    fill="none"
                    stroke="url(#body-metrics-body-fat-stroke)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="7 5"
                  />
              ))
            : null}
        </svg>

        <div className="body-metrics-chart-points">
          {chartDots.map((dot) => (
            <button
              key={dot.id}
              type="button"
              className={`body-metrics-chart-point ${dot.kind}${dot.coincident ? ' is-coincident' : ''}${activeChartEntryId === dot.entryId ? ' is-active' : ''}`}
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
      </div>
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
    </>
  );
}
