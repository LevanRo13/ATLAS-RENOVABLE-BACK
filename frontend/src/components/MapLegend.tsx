import type { Layer, LayerMetadata, SolarMetric } from '../types';
import {
  formatNumber,
  getLayerVisualSignature,
  METRIC_LABELS,
  MONTHS_ES,
  resolveActiveNumericAttribute,
} from '../utils/layerStyles';
import { LayerSwatch } from './LayerSwatch';

interface MapLegendProps {
  activeLayers: Layer[];
  metadataMap: Record<string, LayerMetadata>;
  opacities: Record<string, number>;
  activeMonth: number | null;
  metric: SolarMetric;
  activeFilterCounts: Record<string, number>;
}

export function MapLegend({
  activeLayers,
  metadataMap,
  opacities,
  activeMonth,
  metric,
  activeFilterCounts,
}: MapLegendProps) {
  if (activeLayers.length === 0) {
    return null;
  }

  const monthText = activeMonth
    ? MONTHS_ES.find((m) => m.value === activeMonth)?.short
    : 'Anual';

  return (
    <aside
      aria-label="Leyenda del mapa"
      className="hud-panel animate-hud-in max-h-[42vh] w-64 overflow-y-auto rounded-2xl p-3 text-xs"
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-700/60 pb-2">
        <span className="text-[11px] font-semibold tracking-wide text-slate-200 uppercase">
          Leyenda ({activeLayers.length})
        </span>
        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
          {monthText} · {METRIC_LABELS[metric].short}
        </span>
      </div>

      <ul className="space-y-2.5">
        {activeLayers.map((layer, index) => {
          const sig = getLayerVisualSignature(layer, index);
          const meta = metadataMap[layer.id];
          const activeAttr = resolveActiveNumericAttribute(meta, activeMonth, metric);
          const stat = activeAttr ? meta?.stats?.[activeAttr] : undefined;
          const opacity = opacities[layer.id] ?? layer.opacity;
          const filterCount = activeFilterCounts[layer.id] ?? 0;

          return (
            <li
              key={layer.id}
              className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-2"
            >
              <div className="flex items-start gap-2">
                <LayerSwatch signature={sig} geometryType={meta?.geometryType} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-100" title={layer.name}>
                    {layer.name}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                    <span>{layer.category?.name}</span>
                    <span className="font-mono text-slate-500">
                      {Math.round(opacity * 100)}%
                    </span>
                    {filterCount > 0 && (
                      <span className="rounded bg-sky-500/20 px-1 py-px font-mono text-[9px] text-sky-300">
                        {filterCount} {filterCount === 1 ? 'filtro' : 'filtros'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {stat && activeAttr && (
                <div className="mt-2">
                  <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="truncate font-mono" title={activeAttr}>
                      {activeAttr}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full rounded-full ring-1 ring-white/10"
                    style={{
                      background: `linear-gradient(90deg, ${sig.stops.join(', ')})`,
                    }}
                  />
                  <div className="mt-0.5 flex justify-between font-mono text-[9px] text-slate-400">
                    <span>{formatNumber(stat.min)}</span>
                    <span>{formatNumber(stat.avg)}</span>
                    <span>{formatNumber(stat.max)}</span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
