export type ChartEntry = {
  id: string;
  date: Date;
  weight: number | null;
  bodyFat: number | null;
};

export type ChartPoint = { x: number; y: number };

export type ChartDot = {
  id: string;
  entryId: string;
  kind: 'weight' | 'bodyFat';
  left: number;
  top: number;
  label: string;
  coincident?: boolean;
};

export const closestChartDot = (dots: ChartDot[], x: number, y: number, width: number, height: number) =>
  dots.reduce((closest, dot) => {
    const distance = (point: ChartDot) => (point.left * width / 100 - x) ** 2 + (point.top * height / 100 - y) ** 2;
    return distance(dot) < distance(closest) ? dot : closest;
  });

const CHART_POINT_LIMIT = 120;
export const CHART_WIDTH = 320;
export const CHART_HEIGHT = 220;
export const CHART_PADDING_X = 54;
export const CHART_PADDING_Y = 16;

export const getSeriesBounds = (values: number[], upperLimit = Infinity) => {
  if (values.length === 0) {
    return { min: 0, max: 1 };
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = Math.max((10 - (max - min)) / 2, (max - min) * 0.15);
  const ceiling = Math.max(upperLimit, Math.ceil(max));
  const lower = Math.max(0, Math.floor(min - padding));
  const upper = Math.min(ceiling, Math.max(Math.ceil(max + padding), lower + 10));
  return { min: Math.min(lower, upper - 10), max: upper };
};

export const scalePoint = (x: number, value: number, min: number, max: number): ChartPoint => {
  const innerHeight = CHART_HEIGHT - CHART_PADDING_Y * 2;
  const normalizedY = (value - min) / (max - min || 1);

  return {
    x,
    y: CHART_HEIGHT - CHART_PADDING_Y - innerHeight * normalizedY,
  };
};

export const buildSeriesSegments = (
  entries: ChartEntry[],
  getValue: (entry: ChartEntry) => number | null,
  min: number,
  max: number,
) => {
  const segments: ChartPoint[][] = [];
  let currentSegment: ChartPoint[] = [];

  entries.forEach((entry) => {
    const value = getValue(entry);

    if (value == null || !Number.isFinite(value)) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
        currentSegment = [];
      }

      return;
    }

    currentSegment.push(scalePoint(getPointX(entry.date, entries), value, min, max));
  });

  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  return segments;
};

export const buildPathData = (points: ChartPoint[]) =>
  points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');

export const getPointX = (date: Date, entries: ChartEntry[]) => {
  const innerWidth = CHART_WIDTH - CHART_PADDING_X * 2;
  const start = entries[0].date.getTime();
  const end = entries[entries.length - 1].date.getTime();
  const normalizedX = start === end ? 0.5 : (date.getTime() - start) / (end - start);

  return CHART_PADDING_X + innerWidth * normalizedX;
};

export const sampleChartEntries = (entries: ChartEntry[]) => {
  if (entries.length <= CHART_POINT_LIMIT) {
    return entries;
  }

  const indexes = new Set<number>();

  for (let index = 0; index < CHART_POINT_LIMIT; index += 1) {
    indexes.add(Math.round((index * (entries.length - 1)) / (CHART_POINT_LIMIT - 1)));
  }

  return Array.from(indexes)
    .sort((left, right) => left - right)
    .map((index) => entries[index]);
};
