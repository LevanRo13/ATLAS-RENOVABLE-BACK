import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MapPinIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type { InspectedFeature } from '../types';
import { formatCoord, formatNumber } from '../utils/layerStyles';

interface FeaturePopupProps {
  features: InspectedFeature[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
}

function renderValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') return formatNumber(value, 4);
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function FeaturePopup({
  features,
  selectedIndex,
  onSelectIndex,
  onClose,
}: FeaturePopupProps) {
  if (features.length === 0) return null;

  const safeIndex = Math.min(selectedIndex, features.length - 1);
  const current = features[safeIndex];
  const entries = Object.entries(current.properties);

  return (
    <aside
      aria-label="Inspector de entidad"
      className="hud-panel animate-hud-in flex max-h-[65vh] w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl"
    >
      <div
        className="flex items-start justify-between gap-2 border-b border-slate-700/60 px-4 py-3"
        style={{
          borderTop: `3px solid ${current.color}`,
        }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/20"
              style={{ backgroundColor: current.color }}
            />
            <span className="truncate text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              {current.categoryName} · {current.geometryType}
            </span>
          </div>
          <h3 className="mt-0.5 truncate text-sm font-semibold text-white" title={current.layerName}>
            {current.layerName}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Cerrar inspector"
          aria-label="Cerrar inspector"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>

      {features.length > 1 && (
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 px-3 py-1.5 text-[11px]">
          <span className="text-slate-400">
            Superposición: <strong className="font-mono text-slate-200">{safeIndex + 1}</strong> / {features.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => onSelectIndex(Math.max(0, safeIndex - 1))}
              className="rounded p-0.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
              aria-label="Entidad anterior"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safeIndex === features.length - 1}
              onClick={() => onSelectIndex(Math.min(features.length - 1, safeIndex + 1))}
              className="rounded p-0.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
              aria-label="Entidad siguiente"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {current.coordinate && (
        <div className="flex items-center gap-1.5 border-b border-slate-800/80 bg-slate-900/40 px-4 py-1.5 font-mono text-[10px] text-slate-400">
          <MapPinIcon className="h-3.5 w-3.5 text-amber-400" />
          <span>
            Lat {formatCoord(current.coordinate[1])}, Lon {formatCoord(current.coordinate[0])}
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {entries.length === 0 ? (
          <p className="text-xs text-slate-400">
            Esta entidad no contiene atributos registrados.
          </p>
        ) : (
          <dl className="divide-y divide-slate-800/80 text-xs">
            {entries.map(([key, value]) => (
              <div key={key} className="grid grid-cols-5 gap-2 py-1.5">
                <dt
                  className="col-span-2 truncate font-mono text-[11px] text-slate-400"
                  title={key}
                >
                  {key}
                </dt>
                <dd
                  className="col-span-3 break-words font-medium text-slate-100"
                  title={renderValue(value)}
                >
                  {renderValue(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </aside>
  );
}
