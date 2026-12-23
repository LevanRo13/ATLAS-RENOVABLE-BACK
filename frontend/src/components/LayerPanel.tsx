import { useMemo, useState } from 'react';
import {
  AdjustmentsHorizontalIcon,
  ArrowDownTrayIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  Square3Stack3DIcon,
  ViewfinderCircleIcon,
} from '@heroicons/react/24/outline';
import type {
  AttributeFilterRange,
  Category,
  Layer,
  LayerAttributeFilters,
  LayerMetadata,
  SolarMetric,
} from '../types';
import { formatNumber, getLayerVisualSignature } from '../utils/layerStyles';
import { LayerSwatch } from './LayerSwatch';
import { MonthCalendar } from './MonthCalendar';

// Fix unused icon import safely by using Square3Stack3DIcon in next edit if needed
interface LayerPanelProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  categories: Category[];
  layers: Layer[];
  loadingLayers: boolean;
  layersError: string | null;
  visibleIds: Set<string>;
  opacities: Record<string, number>;
  loadingLayerIds: Set<string>;
  metadataMap: Record<string, LayerMetadata>;
  filters: Record<string, LayerAttributeFilters>;
  activeMonth: number | null;
  metric: SolarMetric;
  onToggleLayer: (layerId: string) => void;
  onOpacityChange: (layerId: string, opacity: number) => void;
  onFilterChange: (layerId: string, attribute: string, range: AttributeFilterRange | null) => void;
  onClearLayerFilters: (layerId: string) => void;
  onZoomToLayer: (layerId: string) => void;
  onDownloadGeoJson: (layer: Layer) => void;
  onMonthChange: (month: number | null) => void;
  onMetricChange: (metric: SolarMetric) => void;
  onRetryLoad: () => void;
}

export function LayerPanel({
  isOpen,
  onToggleOpen,
  categories,
  layers,
  loadingLayers,
  layersError,
  visibleIds,
  opacities,
  loadingLayerIds,
  metadataMap,
  filters,
  activeMonth,
  metric,
  onToggleLayer,
  onOpacityChange,
  onFilterChange,
  onClearLayerFilters,
  onZoomToLayer,
  onDownloadGeoJson,
  onMonthChange,
  onMetricChange,
  onRetryLoad,
}: LayerPanelProps) {
  const [search, setSearch] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(() => new Set());
  const [expandedFilters, setExpandedFilters] = useState<Set<string>>(() => new Set());

  const grouped = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? layers.filter(
          (l) =>
            l.name.toLowerCase().includes(term) ||
            (l.description ?? '').toLowerCase().includes(term) ||
            l.category.name.toLowerCase().includes(term),
        )
      : layers;

    const categoryMap = new Map<string, { category: Category; items: Layer[] }>();
    for (const cat of categories) {
      categoryMap.set(cat.id, { category: cat, items: [] });
    }
    for (const layer of filtered) {
      const existing = categoryMap.get(layer.categoryId);
      if (existing) {
        existing.items.push(layer);
      } else {
        categoryMap.set(layer.categoryId, { category: layer.category, items: [layer] });
      }
    }

    return Array.from(categoryMap.values()).filter(
      (g) => g.items.length > 0 || !term,
    );
  }, [categories, layers, search]);

  const toggleCategory = (catId: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const toggleFilters = (layerId: string) => {
    setExpandedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(layerId)) next.delete(layerId);
      else next.add(layerId);
      return next;
    });
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="hud-panel flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-amber-400/50 hover:text-amber-300"
        title="Abrir panel de capas y filtros"
      >
        <Square3Stack3DIcon className="h-4 w-4 text-amber-400" />
        <span>Capas ({visibleIds.size})</span>
        <ChevronRightIcon className="h-3.5 w-3.5 text-slate-400" />
      </button>
    );
  }

  return (
    <aside
      aria-label="Panel de capas y filtros"
      className="hud-panel animate-hud-in flex h-full w-80 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-700/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <AdjustmentsHorizontalIcon className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold tracking-tight text-white">
            Capas y filtros
          </h2>
          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
            {visibleIds.size}/{layers.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          title="Contraer panel"
          aria-label="Contraer panel"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-800/80 px-3 py-2.5">
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar capa o categoría..."
            className="w-full rounded-lg border border-slate-700/70 bg-slate-950/70 py-1.5 pr-2.5 pl-8 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/70 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        <MonthCalendar
          activeMonth={activeMonth}
          metric={metric}
          onMonthChange={onMonthChange}
          onMetricChange={onMetricChange}
        />

        {loadingLayers ? (
          <div className="space-y-2 py-4 text-center text-xs text-slate-400">
            <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-400" />
            <p>Cargando catálogo de capas...</p>
          </div>
        ) : layersError ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <p>{layersError}</p>
            <button
              type="button"
              onClick={onRetryLoad}
              className="mt-2 rounded-lg bg-rose-500/20 px-2.5 py-1 font-medium text-rose-100 hover:bg-rose-500/30"
            >
              Reintentar
            </button>
          </div>
        ) : layers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-4 text-center text-xs text-slate-400">
            <p className="font-medium text-slate-300">No hay capas cargadas todavía</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Un administrador puede subir archivos GeoJSON, CSV o Excel desde el Panel Admin.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {grouped.map(({ category, items }) => {
              const isCollapsed = collapsedCategories.has(category.id);
              const activeInCat = items.filter((l) => visibleIds.has(l.id)).length;
              return (
                <section
                  key={category.id}
                  className="overflow-hidden rounded-xl border border-slate-700/50 bg-slate-900/45"
                >
                  <button
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-slate-800/50"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs"
                        style={{
                          backgroundColor: `${category.color ?? '#f59e0b'}22`,
                          color: category.color ?? '#f59e0b',
                        }}
                      >
                        {category.icon || '◆'}
                      </span>
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {category.name}
                      </span>
                      {activeInCat > 0 && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: category.color ?? '#f59e0b' }}
                          title={`${activeInCat} capa(s) activa(s)`}
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                      <span className="font-mono">{items.length}</span>
                      {isCollapsed ? (
                        <ChevronDownIcon className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronUpIcon className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="divide-y divide-slate-800/70 border-t border-slate-800/70">
                      {items.length === 0 ? (
                        <p className="px-3 py-2.5 text-[11px] text-slate-500">
                          Sin capas en esta categoría.
                        </p>
                      ) : (
                        items.map((layer) => {
                          const globalIndex = layers.findIndex((x) => x.id === layer.id);
                          const sig = getLayerVisualSignature(layer, globalIndex >= 0 ? globalIndex : 0);
                          const isVisible = visibleIds.has(layer.id);
                          const isLoading = loadingLayerIds.has(layer.id);
                          const opacity = opacities[layer.id] ?? layer.opacity;
                          const meta = metadataMap[layer.id];
                          const layerFilters = filters[layer.id] ?? {};
                          const activeFilterCount = Object.keys(layerFilters).length;
                          const statsEntries = Object.entries(meta?.stats ?? {});
                          const showFilters = expandedFilters.has(layer.id);

                          return (
                            <div
                              key={layer.id}
                              className={`p-2.5 transition ${
                                isVisible ? 'bg-slate-800/45' : 'hover:bg-slate-800/25'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <input
                                  id={`layer-${layer.id}`}
                                  type="checkbox"
                                  checked={isVisible}
                                  onChange={() => onToggleLayer(layer.id)}
                                  className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer rounded border-slate-600 bg-slate-950 accent-amber-500"
                                />
                                <LayerSwatch
                                  signature={sig}
                                  geometryType={meta?.geometryType}
                                  size="md"
                                />
                                <label
                                  htmlFor={`layer-${layer.id}`}
                                  className="min-w-0 flex-1 cursor-pointer"
                                >
                                  <span className="block truncate text-xs font-medium text-slate-100">
                                    {layer.name}
                                  </span>
                                  <span className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                                    <span>{layer.featureCount} elem.</span>
                                    {isLoading && (
                                      <span className="text-amber-300">Cargando...</span>
                                    )}
                                    {activeFilterCount > 0 && (
                                      <span className="text-sky-300">
                                        · {activeFilterCount} filtro(s)
                                      </span>
                                    )}
                                  </span>
                                </label>
                              </div>

                              {isVisible && (
                                <div className="mt-2.5 space-y-2 pl-5">
                                  <div className="flex items-center gap-2">
                                    <span className="w-12 text-[10px] text-slate-400">
                                      Opacidad
                                    </span>
                                    <input
                                      type="range"
                                      min={0.05}
                                      max={1}
                                      step={0.05}
                                      value={opacity}
                                      onChange={(e) =>
                                        onOpacityChange(layer.id, Number(e.target.value))
                                      }
                                      className="atlas-range flex-1"
                                      style={{
                                        ['--range-color' as string]: sig.primaryColor,
                                      }}
                                      aria-label={`Opacidad de ${layer.name}`}
                                    />
                                    <span className="w-8 text-right font-mono text-[10px] text-slate-300">
                                      {Math.round(opacity * 100)}%
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onZoomToLayer(layer.id)}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-700/70 bg-slate-950/60 px-2 py-1 text-[10px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
                                      title="Centrar mapa en esta capa"
                                    >
                                      <ViewfinderCircleIcon className="h-3 w-3" />
                                      Enfocar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDownloadGeoJson(layer)}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-700/70 bg-slate-950/60 px-2 py-1 text-[10px] text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-200"
                                      title="Descargar GeoJSON"
                                    >
                                      <ArrowDownTrayIcon className="h-3 w-3" />
                                      GeoJSON
                                    </button>
                                    {statsEntries.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => toggleFilters(layer.id)}
                                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] transition ${
                                          showFilters || activeFilterCount > 0
                                            ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                                            : 'border-slate-700/70 bg-slate-950/60 text-slate-300 hover:border-sky-400/40'
                                        }`}
                                      >
                                        <FunnelIcon className="h-3 w-3" />
                                        Filtros
                                      </button>
                                    )}
                                  </div>

                                  {showFilters && statsEntries.length > 0 && (
                                    <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-950/75 p-2.5">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-semibold text-slate-300 uppercase">
                                          Filtros numéricos
                                        </span>
                                        {activeFilterCount > 0 && (
                                          <button
                                            type="button"
                                            onClick={() => onClearLayerFilters(layer.id)}
                                            className="text-[10px] text-amber-300 hover:underline"
                                          >
                                            Limpiar
                                          </button>
                                        )}
                                      </div>

                                      {statsEntries.slice(0, 6).map(([attr, stat]) => {
                                        if (stat.min === stat.max) return null;
                                        const current = layerFilters[attr] ?? {
                                          min: stat.min,
                                          max: stat.max,
                                        };
                                        const step =
                                          (stat.max - stat.min) >= 100
                                            ? 1
                                            : Number(((stat.max - stat.min) / 100).toFixed(4)) || 0.01;
                                        const isActive = Boolean(layerFilters[attr]);

                                        return (
                                          <div key={attr} className="space-y-1">
                                            <div className="flex items-center justify-between text-[10px]">
                                              <span
                                                className={`truncate font-mono ${
                                                  isActive ? 'text-sky-300' : 'text-slate-300'
                                                }`}
                                                title={attr}
                                              >
                                                {attr}
                                              </span>
                                              <span className="font-mono text-slate-400">
                                                {formatNumber(current.min)} – {formatNumber(current.max)}
                                              </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                              <label className="block text-[9px] text-slate-500">
                                                Mín ({formatNumber(stat.min)})
                                                <input
                                                  type="number"
                                                  step={step}
                                                  min={stat.min}
                                                  max={current.max}
                                                  value={current.min}
                                                  onChange={(e) => {
                                                    const val = Number(e.target.value);
                                                    if (!Number.isFinite(val)) return;
                                                    const nextMin = Math.max(stat.min, Math.min(val, current.max));
                                                    if (nextMin === stat.min && current.max === stat.max) {
                                                      onFilterChange(layer.id, attr, null);
                                                    } else {
                                                      onFilterChange(layer.id, attr, {
                                                        min: nextMin,
                                                        max: current.max,
                                                      });
                                                    }
                                                  }}
                                                  className="mt-0.5 w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-100 focus:border-sky-400 focus:outline-none"
                                                />
                                              </label>
                                              <label className="block text-[9px] text-slate-500">
                                                Máx ({formatNumber(stat.max)})
                                                <input
                                                  type="number"
                                                  step={step}
                                                  min={current.min}
                                                  max={stat.max}
                                                  value={current.max}
                                                  onChange={(e) => {
                                                    const val = Number(e.target.value);
                                                    if (!Number.isFinite(val)) return;
                                                    const nextMax = Math.min(stat.max, Math.max(val, current.min));
                                                    if (current.min === stat.min && nextMax === stat.max) {
                                                      onFilterChange(layer.id, attr, null);
                                                    } else {
                                                      onFilterChange(layer.id, attr, {
                                                        min: current.min,
                                                        max: nextMax,
                                                      });
                                                    }
                                                  }}
                                                  className="mt-0.5 w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-100 focus:border-sky-400 focus:outline-none"
                                                />
                                              </label>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
