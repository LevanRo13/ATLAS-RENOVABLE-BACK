import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import 'ol/ol.css';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import OSM from 'ol/source/OSM';
import GeoJSON from 'ol/format/GeoJSON';
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj';
import { defaults as defaultControls, ScaleLine } from 'ol/control';
import { Circle as CircleStyle, Fill, RegularShape, Stroke, Style } from 'ol/style';
import type FeatureLike from 'ol/Feature';
import { HomeIcon } from '@heroicons/react/24/outline';
import { layersApi } from '../api/layers';
import { mapsApi } from '../api/maps';
import { exportApi, triggerBrowserDownload } from '../api/export';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { LayerPanel } from '../components/LayerPanel';
import { BaseMapSwitcher } from '../components/BaseMapSwitcher';
import { MapLegend } from '../components/MapLegend';
import { FeaturePopup } from '../components/FeaturePopup';
import { SavedMapsModal } from '../components/SavedMapsModal';
import { Toast } from '../components/Toast';
import type { ToastItem } from '../components/Toast';
import type {
  AtlasExportPayload,
  AttributeFilterRange,
  BaseMapId,
  Category,
  InspectedFeature,
  Layer,
  LayerAttributeFilters,
  LayerMetadata,
  MapConfig,
  SavedMap,
  SolarMetric,
} from '../types';
import {
  formatCoord,
  getLayerVisualSignature,
  hexWithAlpha,
  METRIC_LABELS,
  MONTHS_ES,
  pickColorFromRamp,
  resolveActiveNumericAttribute,
} from '../utils/layerStyles';
import type { LayerVisualSignature } from '../utils/layerStyles';

const MENDOZA_CENTER: [number, number] = [-68.84, -32.89];
const MENDOZA_ZOOM = 7.5;

const geoJsonFormat = new GeoJSON({
  dataProjection: 'EPSG:4326',
  featureProjection: 'EPSG:3857',
});

function createPatternFill(
  color: string,
  pattern: LayerVisualSignature['pattern'],
  alpha = 0.42,
): Fill {
  if (pattern === 'solid') {
    return new Fill({ color: hexWithAlpha(color, alpha) });
  }

  const canvas = document.createElement('canvas');
  canvas.width = 10;
  canvas.height = 10;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Fill({ color: hexWithAlpha(color, alpha) });
  }

  ctx.fillStyle = hexWithAlpha(color, alpha * 0.45);
  ctx.fillRect(0, 0, 10, 10);
  ctx.strokeStyle = hexWithAlpha(color, Math.min(1, alpha + 0.35));
  ctx.fillStyle = hexWithAlpha(color, Math.min(1, alpha + 0.35));
  ctx.lineWidth = 1.6;

  if (pattern === 'hatch') {
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(10, 0);
    ctx.stroke();
  } else if (pattern === 'cross') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 10);
    ctx.moveTo(10, 0);
    ctx.lineTo(0, 10);
    ctx.stroke();
  } else if (pattern === 'dots') {
    ctx.beginPath();
    ctx.arc(5, 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return new Fill({ color: ctx.createPattern(canvas, 'repeat') ?? hexWithAlpha(color, alpha) });
}

function createPointImage(color: string, strokeColor: string, marker: LayerVisualSignature['marker']) {
  const stroke = new Stroke({ color: '#f8fafc', width: 1.5 });
  const fill = new Fill({ color });

  switch (marker) {
    case 'diamond':
      return new RegularShape({ points: 4, radius: 7.5, angle: 0, fill, stroke });
    case 'square':
      return new RegularShape({ points: 4, radius: 7, angle: Math.PI / 4, fill, stroke });
    case 'triangle':
      return new RegularShape({ points: 3, radius: 8, angle: 0, fill, stroke });
    default:
      return new CircleStyle({
        radius: 6.5,
        fill,
        stroke: new Stroke({ color: strokeColor === '#f8fafc' ? '#fff' : '#f8fafc', width: 1.5 }),
      });
  }
}

function featureMatchesFilters(
  props: Record<string, unknown>,
  layerFilters?: LayerAttributeFilters,
): boolean {
  if (!layerFilters) return true;
  for (const [attr, range] of Object.entries(layerFilters)) {
    const raw = props[attr];
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isFinite(num)) return false;
    if (num < range.min || num > range.max) return false;
  }
  return true;
}

function buildFeatureStyle(
  feature: FeatureLike,
  layer: Layer,
  layerIndex: number,
  metadata: LayerMetadata | undefined,
  activeMonth: number | null,
  metric: SolarMetric,
  layerFilters: LayerAttributeFilters | undefined,
): Style | undefined {
  const props = feature.getProperties() as Record<string, unknown>;
  if (!featureMatchesFilters(props, layerFilters)) {
    return undefined;
  }

  const sig = getLayerVisualSignature(layer, layerIndex);
  const activeAttr = resolveActiveNumericAttribute(metadata, activeMonth, metric);
  const stat = activeAttr ? metadata?.stats?.[activeAttr] : undefined;

  let resolvedColor = sig.primaryColor;
  if (activeAttr && stat && stat.max > stat.min) {
    const rawVal = props[activeAttr];
    const numVal = typeof rawVal === 'number' ? rawVal : Number(rawVal);
    if (Number.isFinite(numVal)) {
      const ratio = (numVal - stat.min) / (stat.max - stat.min);
      resolvedColor = pickColorFromRamp(sig.stops, ratio);
    }
  }

  const geomType = feature.getGeometry()?.getType() ?? '';
  if (geomType.includes('Point')) {
    return new Style({
      image: createPointImage(resolvedColor, sig.strokeColor, sig.marker),
    });
  }

  if (geomType.includes('Line')) {
    return new Style({
      stroke: new Stroke({
        color: resolvedColor,
        width: 3,
        lineDash: sig.dash,
      }),
    });
  }

  return new Style({
    fill: createPatternFill(resolvedColor, sig.pattern, 0.45),
    stroke: new Stroke({
      color: sig.strokeColor,
      width: 1.6,
      lineDash: sig.dash ? sig.dash.slice(0, 2) : undefined,
    }),
  });
}

function captureOpenLayersSnapshot(olMap: Map): string | null {
  try {
    const size = olMap.getSize();
    if (!size) return null;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = size[0];
    exportCanvas.height = size[1];
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return null;

    const canvases = olMap
      .getViewport()
      .querySelectorAll<HTMLCanvasElement>('.ol-layer canvas, canvas.ol-layer');

    canvases.forEach((canvas) => {
      if (canvas.width === 0 || canvas.height === 0) return;
      const opacity = canvas.parentElement?.style.opacity || canvas.style.opacity;
      ctx.globalAlpha = opacity === '' ? 1 : Number(opacity);
      const transform = canvas.style.transform;
      if (transform) {
        const match = transform.match(/^matrix\(([^)]+)\)$/);
        if (match) {
          const vals = match[1].split(',').map(Number);
          ctx.setTransform(vals[0], vals[1], vals[2], vals[3], vals[4], vals[5]);
        }
      } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      ctx.drawImage(canvas, 0, 0);
    });

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    return exportCanvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function MapPage() {
  const { isAuthenticated } = useAuth();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const baseLayersRef = useRef<Record<BaseMapId, TileLayer<XYZ | OSM>> | null>(null);
  const vectorLayersRef = useRef<globalThis.Map<string, VectorLayer<VectorSource>>>(new globalThis.Map());
  const metadataCacheRef = useRef<globalThis.Map<string, LayerMetadata>>(new globalThis.Map());
  const abortControllersRef = useRef<globalThis.Map<string, AbortController>>(new globalThis.Map());
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [loadingLayers, setLoadingLayers] = useState(true);
  const [layersError, setLayersError] = useState<string | null>(null);

  const [baseMap, setBaseMap] = useState<BaseMapId>('satellite');
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 768);
  const [visibleIds, setVisibleIds] = useState<Set<string>>(() => new Set());
  const [opacities, setOpacities] = useState<Record<string, number>>({});
  const [loadingLayerIds, setLoadingLayerIds] = useState<Set<string>>(() => new Set());
  const [metadataMap, setMetadataMap] = useState<Record<string, LayerMetadata>>({});
  const [filters, setFilters] = useState<Record<string, LayerAttributeFilters>>({});
  const [activeMonth, setActiveMonth] = useState<number | null>(null);
  const [metric, setMetric] = useState<SolarMetric>('promedio');

  const [inspectedFeatures, setInspectedFeatures] = useState<InspectedFeature[]>([]);
  const [selectedFeatureIndex, setSelectedFeatureIndex] = useState(0);
  const [cursorCoords, setCursorCoords] = useState<[number, number] | null>(null);

  const [savedMapsOpen, setSavedMapsOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'png' | 'pdf' | null>(null);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Refs for OpenLayers event handlers to read latest state without recreating map
  const layersRef = useRef<Layer[]>(layers);
  const metadataMapRef = useRef<Record<string, LayerMetadata>>(metadataMap);
  const filtersRef = useRef<Record<string, LayerAttributeFilters>>(filters);
  const opacitiesRef = useRef<Record<string, number>>(opacities);
  const activeMonthRef = useRef<number | null>(activeMonth);
  const metricRef = useRef<SolarMetric>(metric);

  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);
  useEffect(() => {
    metadataMapRef.current = metadataMap;
  }, [metadataMap]);
  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);
  useEffect(() => {
    opacitiesRef.current = opacities;
  }, [opacities]);
  useEffect(() => {
    activeMonthRef.current = activeMonth;
  }, [activeMonth]);
  useEffect(() => {
    metricRef.current = metric;
  }, [metric]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Load categories and layers from backend
  const loadCatalog = useCallback(async () => {
    setLoadingLayers(true);
    setLayersError(null);
    try {
      const [cats, lyrs] = await Promise.all([
        layersApi.listCategories(),
        layersApi.listLayers(),
      ]);
      setCategories(cats);
      setLayers(lyrs);

      const initialVisible = new Set<string>();
      const initialOpacity: Record<string, number> = {};
      for (const layer of lyrs) {
        initialOpacity[layer.id] = layer.opacity;
        if (layer.visible) {
          initialVisible.add(layer.id);
        }
      }
      setVisibleIds(initialVisible);
      setOpacities(initialOpacity);
    } catch (err) {
      setLayersError(getApiErrorMessage(err, 'No se pudo cargar el catálogo de capas.'));
    } finally {
      setLoadingLayers(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Initialize OpenLayers map once
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const satelliteLayer = new TileLayer({
      source: new XYZ({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attributions: 'Imágenes © Esri, Maxar, Earthstar Geographics',
        crossOrigin: 'anonymous',
        maxZoom: 19,
      }),
      visible: true,
      zIndex: 0,
    });

    const osmLayer = new TileLayer({
      source: new OSM({
        crossOrigin: 'anonymous',
      }),
      visible: false,
      zIndex: 0,
    });

    const reliefLayer = new TileLayer({
      source: new XYZ({
        url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
        attributions: 'Datos © OpenStreetMap · Relieve © OpenTopoMap (CC-BY-SA)',
        crossOrigin: 'anonymous',
        maxZoom: 17,
      }),
      visible: false,
      zIndex: 0,
    });

    baseLayersRef.current = {
      satellite: satelliteLayer,
      osm: osmLayer,
      relief: reliefLayer,
    };

    const map = new Map({
      target: mapContainerRef.current,
      layers: [satelliteLayer, osmLayer, reliefLayer],
      view: new View({
        center: fromLonLat(MENDOZA_CENTER),
        zoom: MENDOZA_ZOOM,
        minZoom: 4,
        maxZoom: 19,
      }),
      controls: defaultControls({ rotate: false }).extend([
        new ScaleLine({ units: 'metric' }),
      ]),
    });

    const handleSingleClick = (event: { pixel: number[]; coordinate: number[] }) => {
      const found: InspectedFeature[] = [];
      const [lon, lat] = toLonLat(event.coordinate) as [number, number];

      map.forEachFeatureAtPixel(
        event.pixel,
        (feature, olLayer) => {
          const layerId = olLayer?.get('atlasLayerId') as string | undefined;
          if (!layerId) return;
          const layerObj = layersRef.current.find((l) => l.id === layerId);
          if (!layerObj) return;

          const props = { ...(feature.getProperties() as Record<string, unknown>) };
          delete props.geometry;

          if (!featureMatchesFilters(props, filtersRef.current[layerId])) {
            return;
          }

          const idx = layersRef.current.findIndex((l) => l.id === layerId);
          const sig = getLayerVisualSignature(layerObj, idx >= 0 ? idx : 0);

          found.push({
            layerId,
            layerName: layerObj.name,
            categoryName: layerObj.category?.name ?? 'Capa',
            color: sig.primaryColor,
            geometryType: feature.getGeometry()?.getType() ?? 'Geometry',
            properties: props,
            coordinate: [lon, lat],
          });
        },
        { hitTolerance: 6 },
      );

      setInspectedFeatures(found);
      setSelectedFeatureIndex(0);
    };

    const handlePointerMove = (event: { pixel: number[]; coordinate: number[]; dragging: boolean }) => {
      if (event.dragging) return;
      const [lon, lat] = toLonLat(event.coordinate) as [number, number];
      setCursorCoords([lon, lat]);
      const hit = map.hasFeatureAtPixel(event.pixel, { hitTolerance: 4 });
      map.getTargetElement().style.cursor = hit ? 'pointer' : '';
    };

    map.on('singleclick', handleSingleClick);
    map.on('pointermove', handlePointerMove);
    mapRef.current = map;

    return () => {
      abortControllersRef.current.forEach((ctrl) => ctrl.abort());
      abortControllersRef.current.clear();

      map.un('singleclick', handleSingleClick);
      map.un('pointermove', handlePointerMove);

      vectorLayersRef.current.forEach((vLayer) => {
        vLayer.getSource()?.clear();
        map.removeLayer(vLayer);
      });
      vectorLayersRef.current.clear();

      map.setTarget(undefined);
      mapRef.current = null;
      baseLayersRef.current = null;
    };
  }, []);

  // Switch base map
  useEffect(() => {
    const bases = baseLayersRef.current;
    if (!bases) return;
    bases.satellite.setVisible(baseMap === 'satellite');
    bases.osm.setVisible(baseMap === 'osm');
    bases.relief.setVisible(baseMap === 'relief');
  }, [baseMap]);

  // Ensure vector layer loaded & synced for visible IDs
  const ensureLayerLoaded = useCallback(
    async (layer: Layer) => {
      const map = mapRef.current;
      if (!map) return;

      if (vectorLayersRef.current.has(layer.id)) {
        const existing = vectorLayersRef.current.get(layer.id)!;
        existing.setVisible(true);
        existing.setOpacity(opacitiesRef.current[layer.id] ?? layer.opacity);
        existing.changed();
        return;
      }

      if (abortControllersRef.current.has(layer.id)) return;
      const controller = new AbortController();
      abortControllersRef.current.set(layer.id, controller);

      setLoadingLayerIds((prev) => {
        const next = new Set(prev);
        next.add(layer.id);
        return next;
      });

      try {
        const [geojson, meta] = await Promise.all([
          layersApi.getLayerGeoJson(layer.id, controller.signal),
          metadataCacheRef.current.has(layer.id)
            ? Promise.resolve(metadataCacheRef.current.get(layer.id)!)
            : layersApi.getLayerMetadata(layer.id, controller.signal),
        ]);

        metadataCacheRef.current.set(layer.id, meta);
        setMetadataMap((prev) => ({ ...prev, [layer.id]: meta }));

        const features = geoJsonFormat.readFeatures(geojson);
        const source = new VectorSource({ features });
        const vectorLayer = new VectorLayer({
          source,
          opacity: opacitiesRef.current[layer.id] ?? layer.opacity,
          zIndex: 10 + (layer.zIndex ?? 1),
          style: (feature) => {
            const currentLayer =
              layersRef.current.find((l) => l.id === layer.id) ?? layer;
            const currentIndex = layersRef.current.findIndex((l) => l.id === layer.id);
            return buildFeatureStyle(
              feature as FeatureLike,
              currentLayer,
              currentIndex >= 0 ? currentIndex : 0,
              metadataMapRef.current[layer.id] ?? meta,
              activeMonthRef.current,
              metricRef.current,
              filtersRef.current[layer.id],
            );
          },
        });
        vectorLayer.set('atlasLayerId', layer.id);

        if (mapRef.current) {
          mapRef.current.addLayer(vectorLayer);
          vectorLayersRef.current.set(layer.id, vectorLayer);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        notify(
          `No se pudo cargar la capa "${layer.name}": ${getApiErrorMessage(err)}`,
          'error',
        );
        setVisibleIds((prev) => {
          const next = new Set(prev);
          next.delete(layer.id);
          return next;
        });
      } finally {
        abortControllersRef.current.delete(layer.id);
        setLoadingLayerIds((prev) => {
          const next = new Set(prev);
          next.delete(layer.id);
          return next;
        });
      }
    },
    [notify],
  );

  // Sync visible layers and lazy-load newly enabled ones
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    layers.forEach((layer) => {
      const isVis = visibleIds.has(layer.id);
      const existing = vectorLayersRef.current.get(layer.id);

      if (isVis) {
        if (existing) {
          existing.setVisible(true);
          existing.setOpacity(opacitiesRef.current[layer.id] ?? layer.opacity);
        } else {
          void ensureLayerLoaded(layer);
        }
      } else if (existing) {
        existing.setVisible(false);
      }
    });
  }, [layers, visibleIds, ensureLayerLoaded]);

  // Re-style layers when month, metric, or numeric filters change
  useEffect(() => {
    vectorLayersRef.current.forEach((vLayer) => {
      vLayer.changed();
    });
  }, [activeMonth, metric, filters, metadataMap]);

  const handleToggleLayer = useCallback((layerId: string) => {
    setVisibleIds((prev) => {
      const next = new Set(prev);
      if (next.has(layerId)) next.delete(layerId);
      else next.add(layerId);
      return next;
    });
  }, []);

  const handleOpacityChange = useCallback((layerId: string, opacity: number) => {
    setOpacities((prev) => ({ ...prev, [layerId]: opacity }));
    const vLayer = vectorLayersRef.current.get(layerId);
    if (vLayer) {
      vLayer.setOpacity(opacity);
    }
  }, []);

  const handleFilterChange = useCallback(
    (layerId: string, attribute: string, range: AttributeFilterRange | null) => {
      setFilters((prev) => {
        const current = { ...(prev[layerId] ?? {}) };
        if (range === null) {
          delete current[attribute];
        } else {
          current[attribute] = range;
        }
        return { ...prev, [layerId]: current };
      });
    },
    [],
  );

  const handleClearLayerFilters = useCallback((layerId: string) => {
    setFilters((prev) => {
      const next = { ...prev };
      delete next[layerId];
      return next;
    });
  }, []);

  const handleZoomToLayer = useCallback((layerId: string) => {
    const map = mapRef.current;
    if (!map) return;

    const meta = metadataMapRef.current[layerId];
    if (meta?.bbox && meta.bbox.length === 4) {
      const extent = transformExtent(meta.bbox, 'EPSG:4326', 'EPSG:3857');
      map.getView().fit(extent, { padding: [64, 64, 64, 64], duration: 500, maxZoom: 14 });
      return;
    }

    const vLayer = vectorLayersRef.current.get(layerId);
    const extent = vLayer?.getSource()?.getExtent();
    if (extent && extent.every(Number.isFinite)) {
      map.getView().fit(extent, { padding: [64, 64, 64, 64], duration: 500, maxZoom: 14 });
    }
  }, []);

  const handleResetView = useCallback(() => {
    mapRef.current?.getView().animate({
      center: fromLonLat(MENDOZA_CENTER),
      zoom: MENDOZA_ZOOM,
      duration: 450,
    });
  }, []);

  const handleDownloadGeoJson = useCallback(
    async (layer: Layer) => {
      try {
        const blob = await exportApi.downloadLayerGeoJson(layer.id);
        triggerBrowserDownload(blob, `${layer.slug}.geojson`);
        notify(`GeoJSON "${layer.name}" descargado.`, 'success');
      } catch (err) {
        notify(getApiErrorMessage(err, 'No se pudo descargar el GeoJSON.'), 'error');
      }
    },
    [notify],
  );

  const getCurrentConfig = useCallback((): MapConfig => {
    const view = mapRef.current?.getView();
    const center3857 = view?.getCenter() ?? fromLonLat(MENDOZA_CENTER);
    const [lon, lat] = toLonLat(center3857) as [number, number];
    const zoom = view?.getZoom() ?? MENDOZA_ZOOM;

    return {
      center: [Number(lon.toFixed(5)), Number(lat.toFixed(5))],
      zoom: Number(zoom.toFixed(2)),
      baseMap,
      activeMonth,
      metric,
      layers: layers.map((layer) => ({
        id: layer.id,
        visible: visibleIds.has(layer.id),
        opacity: opacities[layer.id] ?? layer.opacity,
        zIndex: layer.zIndex,
        filters: filters[layer.id],
      })),
    };
  }, [baseMap, activeMonth, metric, layers, visibleIds, opacities, filters]);

  const applyMapConfig = useCallback((config: Partial<MapConfig>) => {
    if (config.baseMap && ['satellite', 'osm', 'relief'].includes(config.baseMap)) {
      setBaseMap(config.baseMap);
    }
    if (config.activeMonth !== undefined) {
      setActiveMonth(config.activeMonth);
    }
    if (config.metric && ['maximo', 'promedio', 'acumulado'].includes(config.metric)) {
      setMetric(config.metric);
    }
    if (Array.isArray(config.layers)) {
      const nextVis = new Set<string>();
      const nextOp: Record<string, number> = {};
      const nextFilters: Record<string, LayerAttributeFilters> = {};
      const knownIds = new Set(layersRef.current.map((l) => l.id));

      for (const item of config.layers) {
        if (!knownIds.has(item.id)) continue;
        if (item.visible) nextVis.add(item.id);
        if (typeof item.opacity === 'number') {
          nextOp[item.id] = Math.max(0.05, Math.min(1, item.opacity));
        }
        if (item.filters && Object.keys(item.filters).length > 0) {
          nextFilters[item.id] = item.filters;
        }
      }
      setVisibleIds(nextVis);
      setOpacities((prev) => ({ ...prev, ...nextOp }));
      setFilters(nextFilters);
    }
    if (
      mapRef.current &&
      Array.isArray(config.center) &&
      config.center.length === 2
    ) {
      mapRef.current.getView().animate({
        center: fromLonLat(config.center),
        zoom: typeof config.zoom === 'number' ? config.zoom : MENDOZA_ZOOM,
        duration: 500,
      });
    }
  }, []);

  const handleLoadSavedMap = useCallback(
    (saved: SavedMap) => {
      applyMapConfig(saved.config);
      notify(`Vista "${saved.name}" aplicada.`, 'success');
    },
    [applyMapConfig, notify],
  );

  const handleExportCurrentJson = useCallback(() => {
    const payload: AtlasExportPayload = {
      format: 'atlas-cliope-map',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      name: 'Atlas CLIOPE V2 — Vista actual',
      description: 'Configuración exportada desde el visor GIS de Mendoza',
      config: getCurrentConfig(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBrowserDownload(blob, 'atlas-cliope-vista.atlas.json');
    notify('Configuración .atlas.json exportada.', 'success');
  }, [getCurrentConfig, notify]);

  const handleImportJsonFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as AtlasExportPayload;
        if (!parsed || typeof parsed !== 'object' || !parsed.config) {
          throw new Error('El archivo no tiene el formato .atlas.json esperado.');
        }

        applyMapConfig(parsed.config);

        if (isAuthenticated) {
          const saved = await mapsApi.importMap({
            format: parsed.format ?? 'atlas-cliope-map',
            version: parsed.version ?? '1.0',
            exportedAt: parsed.exportedAt,
            name: parsed.name || file.name.replace(/\.atlas\.json$|\.json$/i, ''),
            description: parsed.description ?? undefined,
            config: parsed.config,
          });
          notify(`Mapa "${saved.name}" importado y guardado en tu cuenta.`, 'success');
        } else {
          notify('Configuración aplicada en el visor (iniciá sesión para guardarla).', 'info');
        }
      } catch (err) {
        notify(getApiErrorMessage(err, 'No se pudo importar el archivo .atlas.json.'), 'error');
      }
    },
    [applyMapConfig, isAuthenticated, notify],
  );

  const activeLayers = useMemo(
    () => layers.filter((l) => visibleIds.has(l.id)),
    [layers, visibleIds],
  );

  const activeFilterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [layerId, f] of Object.entries(filters)) {
      counts[layerId] = Object.keys(f).length;
    }
    return counts;
  }, [filters]);

  const handleExportImage = useCallback(
    async (format: 'png' | 'pdf') => {
      if (!isAuthenticated) {
        notify('Iniciá sesión para exportar el mapa en PNG o PDF.', 'info');
        return;
      }

      setExportingFormat(format);
      try {
        const dataUrl = mapRef.current ? captureOpenLayersSnapshot(mapRef.current) : null;
        const cfg = getCurrentConfig();
        const monthText = activeMonth
          ? MONTHS_ES.find((m) => m.value === activeMonth)?.full ?? 'Anual'
          : 'Anual';
        const layersListHtml =
          activeLayers.length > 0
            ? activeLayers
                .map((l, idx) => {
                  const sig = getLayerVisualSignature(l, idx);
                  return `<li style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                    <span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${sig.primaryColor};"></span>
                    <span>${escapeHtml(l.name)} (${Math.round((opacities[l.id] ?? l.opacity) * 100)}%)</span>
                  </li>`;
                })
                .join('')
            : '<li style="color:#64748b;">Sin capas vectoriales activas</li>';

        const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Atlas CLIOPE V2</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 0; background: #0f172a; color: #f1f5f9; }
      .header { display:flex; justify-content:space-between; align-items:center; padding:16px 24px; background:#09101a; border-bottom:2px solid #f59e0b; }
      .header h1 { margin:0; font-size:18px; }
      .meta { font-size:12px; color:#94a3b8; }
      .content { display:flex; gap:16px; padding:16px 24px; }
      .map-box { flex:1; border:1px solid #334155; border-radius:8px; overflow:hidden; background:#1e293b; min-height:460px; display:flex; align-items:center; justify-content:center; }
      .map-box img { width:100%; height:auto; display:block; }
      .sidebar { width:260px; background:#0b131e; border:1px solid #334155; border-radius:8px; padding:14px; font-size:12px; }
      ul { list-style:none; padding:0; margin:8px 0 0; }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <h1>Atlas CLIOPE V2 — Energías Renovables de Mendoza</h1>
        <div class="meta">Centro: ${cfg.center[1].toFixed(4)}, ${cfg.center[0].toFixed(4)} · Zoom: ${cfg.zoom} · Base: ${escapeHtml(cfg.baseMap)} · Temporal: ${escapeHtml(monthText)} (${escapeHtml(METRIC_LABELS[metric].label)})</div>
      </div>
      <div class="meta">${new Date().toLocaleString('es-AR')}</div>
    </div>
    <div class="content">
      <div class="map-box">
        ${
          dataUrl
            ? `<img src="${dataUrl}" alt="Captura del mapa" />`
            : '<div style="padding:32px;color:#94a3b8;text-align:center;">Vista del mapa (las teselas externas bloquearon la captura directa por CORS).</div>'
        }
      </div>
      <div class="sidebar">
        <strong style="color:#fcd34d;text-transform:uppercase;font-size:11px;">Capas activas</strong>
        <ul>${layersListHtml}</ul>
      </div>
    </div>
  </body>
</html>`;

        const blob = await exportApi.exportImage({
          format,
          title: 'Atlas CLIOPE V2',
          html,
          width: 1280,
          height: 720,
        });
        triggerBrowserDownload(blob, `atlas-cliope-mendoza.${format}`);
        notify(`Exportación ${format.toUpperCase()} generada.`, 'success');
      } catch (err) {
        notify(
          getApiErrorMessage(err, `No se pudo exportar en ${format.toUpperCase()}.`),
          'error',
        );
      } finally {
        setExportingFormat(null);
      }
    },
    [isAuthenticated, getCurrentConfig, activeMonth, activeLayers, opacities, metric, notify],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Hidden file input for importing .atlas.json */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,.atlas.json"
        className="hidden"
        onChange={(e) => void handleImportJsonFile(e)}
      />

      {/* Full-screen OpenLayers map */}
      <div
        ref={mapContainerRef}
        className="atlas-map h-full w-full"
        aria-label="Mapa interactivo de Atlas CLIOPE V2"
      />

      {/* Top compact HUD bar */}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-30 flex items-center justify-center sm:inset-x-4">
        <div className="pointer-events-auto w-full max-w-[1600px]">
          <Navbar
            activeLayers={activeLayers}
            onOpenSavedMaps={() => setSavedMapsOpen(true)}
            onTriggerImportJson={() => importInputRef.current?.click()}
            onExportCurrentJson={handleExportCurrentJson}
            onExportLayerGeoJson={(layer) => void handleDownloadGeoJson(layer)}
            onExportImage={(fmt) => void handleExportImage(fmt)}
            exportingFormat={exportingFormat}
          />
        </div>
      </div>

      {/* Left collapsible Layer & Filter sidebar */}
      <div className="pointer-events-none fixed top-[4.75rem] bottom-4 left-3 z-20 flex flex-col gap-2 sm:left-4">
        <div className="pointer-events-auto min-h-0 flex-1">
          <LayerPanel
            isOpen={panelOpen}
            onToggleOpen={() => setPanelOpen((v) => !v)}
            categories={categories}
            layers={layers}
            loadingLayers={loadingLayers}
            layersError={layersError}
            visibleIds={visibleIds}
            opacities={opacities}
            loadingLayerIds={loadingLayerIds}
            metadataMap={metadataMap}
            filters={filters}
            activeMonth={activeMonth}
            metric={metric}
            onToggleLayer={handleToggleLayer}
            onOpacityChange={handleOpacityChange}
            onFilterChange={handleFilterChange}
            onClearLayerFilters={handleClearLayerFilters}
            onZoomToLayer={handleZoomToLayer}
            onDownloadGeoJson={(layer) => void handleDownloadGeoJson(layer)}
            onMonthChange={setActiveMonth}
            onMetricChange={setMetric}
            onRetryLoad={() => void loadCatalog()}
          />
        </div>
      </div>

      {/* Bottom-center / shifted legend (never overlaps open left panel) */}
      <div
        className={`pointer-events-none fixed bottom-4 z-20 hidden transition-all sm:block ${
          panelOpen ? 'left-[21.75rem]' : 'left-4'
        }`}
      >
        <div className="pointer-events-auto">
          <MapLegend
            activeLayers={activeLayers}
            metadataMap={metadataMap}
            opacities={opacities}
            activeMonth={activeMonth}
            metric={metric}
            activeFilterCounts={activeFilterCounts}
          />
        </div>
      </div>

      {/* Top-right basemap switcher + reset Mendoza view */}
      <div className="pointer-events-none fixed top-[4.75rem] right-3 z-20 flex flex-col items-end gap-2 sm:right-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetView}
            title="Centrar en Mendoza"
            aria-label="Centrar en Mendoza"
            className="hud-chip rounded-xl p-2 text-slate-200 shadow-lg transition hover:border-amber-400/50 hover:text-amber-300"
          >
            <HomeIcon className="h-4 w-4" />
          </button>
          <BaseMapSwitcher value={baseMap} onChange={setBaseMap} />
        </div>

        {/* Feature Inspector Popup */}
        {inspectedFeatures.length > 0 && (
          <div className="pointer-events-auto mt-1">
            <FeaturePopup
              features={inspectedFeatures}
              selectedIndex={selectedFeatureIndex}
              onSelectIndex={setSelectedFeatureIndex}
              onClose={() => setInspectedFeatures([])}
            />
          </div>
        )}
      </div>

      {/* Live cursor coordinates readout */}
      {cursorCoords && (
        <div className="hud-chip pointer-events-none fixed right-16 bottom-6 z-20 hidden rounded-lg px-2.5 py-1 font-mono text-[10px] text-slate-300 md:block">
          Lat {formatCoord(cursorCoords[1])} · Lon {formatCoord(cursorCoords[0])}
        </div>
      )}

      {/* Saved Maps modal */}
      <SavedMapsModal
        isOpen={savedMapsOpen}
        onClose={() => setSavedMapsOpen(false)}
        getCurrentConfig={getCurrentConfig}
        onLoadMap={handleLoadSavedMap}
        onTriggerImportJson={() => importInputRef.current?.click()}
        onNotify={notify}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
