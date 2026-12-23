import type { Layer, LayerMetadata, SolarMetric } from '../types';

export const COLOR_SCHEMES: Record<string, { label: string; stops: string[] }> = {
  YlOrRd: {
    label: 'Solar (Amarillo → Rojo)',
    stops: ['#fef08a', '#facc15', '#fb923c', '#ef4444', '#991b1b'],
  },
  Greens: {
    label: 'Biomasa (Verdes)',
    stops: ['#bbf7d0', '#4ade80', '#10b981', '#047857', '#064e3b'],
  },
  Blues: {
    label: 'Eólica / Hidro (Azules)',
    stops: ['#bae6fd', '#38bdf8', '#0284c7', '#1d4ed8', '#1e3a8a'],
  },
  Oranges: {
    label: 'Geotermia (Naranjas)',
    stops: ['#fed7aa', '#fdba74', '#f97316', '#c2410c', '#7c2d12'],
  },
  Teal: {
    label: 'Hidroenergía (Turquesa)',
    stops: ['#a5f3fc', '#22d3ee', '#06b6d4', '#0e7490', '#164e63'],
  },
  Viridis: {
    label: 'Viridis',
    stops: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'],
  },
  Plasma: {
    label: 'Plasma',
    stops: ['#0d0887', '#7e03a8', '#cc4778', '#f89540', '#f0f921'],
  },
};

export const MONTHS_ES: { value: number; short: string; full: string; aliases: string[] }[] = [
  { value: 1, short: 'Ene', full: 'Enero', aliases: ['ene', 'enero', 'jan', 'january', 'm01', 'mes1', 'mes_1', '01'] },
  { value: 2, short: 'Feb', full: 'Febrero', aliases: ['feb', 'febrero', 'february', 'm02', 'mes2', 'mes_2', '02'] },
  { value: 3, short: 'Mar', full: 'Marzo', aliases: ['mar', 'marzo', 'march', 'm03', 'mes3', 'mes_3', '03'] },
  { value: 4, short: 'Abr', full: 'Abril', aliases: ['abr', 'abril', 'apr', 'april', 'm04', 'mes4', 'mes_4', '04'] },
  { value: 5, short: 'May', full: 'Mayo', aliases: ['may', 'mayo', 'm05', 'mes5', 'mes_5', '05'] },
  { value: 6, short: 'Jun', full: 'Junio', aliases: ['jun', 'junio', 'june', 'm06', 'mes6', 'mes_6', '06'] },
  { value: 7, short: 'Jul', full: 'Julio', aliases: ['jul', 'julio', 'july', 'm07', 'mes7', 'mes_7', '07'] },
  { value: 8, short: 'Ago', full: 'Agosto', aliases: ['ago', 'agosto', 'aug', 'august', 'm08', 'mes8', 'mes_8', '08'] },
  { value: 9, short: 'Sep', full: 'Septiembre', aliases: ['sep', 'sept', 'septiembre', 'set', 'september', 'm09', 'mes9', 'mes_9', '09'] },
  { value: 10, short: 'Oct', full: 'Octubre', aliases: ['oct', 'octubre', 'october', 'm10', 'mes10', 'mes_10', '10'] },
  { value: 11, short: 'Nov', full: 'Noviembre', aliases: ['nov', 'noviembre', 'november', 'm11', 'mes11', 'mes_11', '11'] },
  { value: 12, short: 'Dic', full: 'Diciembre', aliases: ['dic', 'diciembre', 'dec', 'december', 'm12', 'mes12', 'mes_12', '12'] },
];

export const METRIC_LABELS: Record<SolarMetric, { label: string; short: string; keywords: string[] }> = {
  maximo: { label: 'Máximo', short: 'Máx', keywords: ['max', 'maximo', 'máximo', 'peak', 'pico'] },
  promedio: { label: 'Promedio', short: 'Prom', keywords: ['avg', 'mean', 'prom', 'promedio', 'med', 'media'] },
  acumulado: { label: 'Acumulado', short: 'Acum', keywords: ['sum', 'acum', 'acumulado', 'total', 'tot', 'anual'] },
};

export interface LayerVisualSignature {
  primaryColor: string;
  strokeColor: string;
  stops: string[];
  dash: number[] | undefined;
  pattern: 'solid' | 'hatch' | 'cross' | 'dots';
  marker: 'circle' | 'square' | 'diamond' | 'triangle';
}

const FALLBACK_PALETTE = ['#f59e0b', '#10b981', '#38bdf8', '#f97316', '#22d3ee', '#eab308', '#a3e635', '#fb7185'];
const PATTERNS: LayerVisualSignature['pattern'][] = ['solid', 'hatch', 'dots', 'cross'];
const MARKERS: LayerVisualSignature['marker'][] = ['circle', 'diamond', 'square', 'triangle'];
const DASHES: (number[] | undefined)[] = [undefined, [8, 5], [2, 5], [10, 4, 2, 4]];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getSchemeStops(colorScheme?: string, categoryColor?: string | null): string[] {
  if (colorScheme && COLOR_SCHEMES[colorScheme]) {
    return COLOR_SCHEMES[colorScheme].stops;
  }
  if (categoryColor) {
    return [hexWithAlpha(categoryColor, 0.25), hexWithAlpha(categoryColor, 0.5), categoryColor, categoryColor, categoryColor];
  }
  return COLOR_SCHEMES.YlOrRd.stops;
}

export function getLayerVisualSignature(layer: Layer, indexHint?: number): LayerVisualSignature {
  const hash = indexHint ?? hashString(layer.slug || layer.id);
  const scheme = COLOR_SCHEMES[layer.colorScheme];
  const baseColor =
    layer.category?.color ||
    (scheme ? scheme.stops[Math.floor(scheme.stops.length * 0.6)] : undefined) ||
    FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];

  const stops = scheme ? scheme.stops : getSchemeStops(undefined, baseColor);

  return {
    primaryColor: baseColor,
    strokeColor: adjustHexLightness(baseColor, 18),
    stops,
    dash: DASHES[hash % DASHES.length],
    pattern: PATTERNS[hash % PATTERNS.length],
    marker: MARKERS[hash % MARKERS.length],
  };
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return `rgba(245, 158, 11, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function adjustHexLightness(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + amount);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + amount);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + amount);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function pickColorFromRamp(stops: string[], ratio: number): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  if (stops.length === 0) return '#f59e0b';
  const idx = Math.min(stops.length - 1, Math.floor(clamped * stops.length));
  return stops[idx];
}

/**
 * Finds the best matching numeric attribute for the active month & metric.
 */
export function resolveActiveNumericAttribute(
  metadata: LayerMetadata | undefined,
  activeMonth: number | null,
  metric: SolarMetric,
): string | null {
  if (!metadata?.stats) return null;
  const keys = Object.keys(metadata.stats);
  if (keys.length === 0) return null;

  const metricKw = METRIC_LABELS[metric].keywords;

  if (activeMonth !== null) {
    const monthDef = MONTHS_ES.find((m) => m.value === activeMonth);
    if (monthDef) {
      const monthMatches = keys.filter((k) => {
        const lower = k.toLowerCase();
        return monthDef.aliases.some((alias) => {
          const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const rx = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
          return rx.test(lower);
        });
      });
      if (monthMatches.length > 0) {
        const withMetric = monthMatches.find((k) =>
          metricKw.some((kw) => k.toLowerCase().includes(kw)),
        );
        return withMetric ?? monthMatches[0];
      }
    }
  }

  const metricMatch = keys.find((k) => metricKw.some((kw) => k.toLowerCase().includes(kw)));
  if (metricMatch) return metricMatch;

  return keys[0];
}

export function isTemporalLayer(layer: Layer, metadata?: LayerMetadata): boolean {
  const hay = `${layer.name} ${layer.slug} ${layer.category?.slug ?? ''}`.toLowerCase();
  if (hay.includes('solar') || hay.includes('radiac') || hay.includes('irrad') || hay.includes('clima')) {
    return true;
  }
  const attrKeys = Object.keys(metadata?.attributes ?? {});
  return attrKeys.some((k) =>
    MONTHS_ES.some((m) =>
      m.aliases.slice(0, 3).some((alias) => new RegExp(`(^|[^a-z])${alias}([^a-z]|$)`, 'i').test(k)),
    ),
  );
}

export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: Math.abs(value) < 10 && !Number.isInteger(value) ? 1 : 0,
  }).format(value);
}

export function formatDateEs(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-AR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatCoord(value: number): string {
  return value.toFixed(4);
}
