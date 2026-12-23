import { GlobeAltIcon, MapIcon, PhotoIcon } from '@heroicons/react/24/outline';
import type { BaseMapId } from '../types';

interface BaseMapSwitcherProps {
  value: BaseMapId;
  onChange: (baseMap: BaseMapId) => void;
}

const OPTIONS: { id: BaseMapId; label: string; short: string; icon: typeof GlobeAltIcon }[] = [
  { id: 'satellite', label: 'Satelital (Esri)', short: 'Satelital', icon: PhotoIcon },
  { id: 'osm', label: 'OpenStreetMap', short: 'Mapa', icon: MapIcon },
  { id: 'relief', label: 'Relieve (Topo)', short: 'Relieve', icon: GlobeAltIcon },
];

export function BaseMapSwitcher({ value, onChange }: BaseMapSwitcherProps) {
  return (
    <div
      className="hud-chip flex items-center gap-1 rounded-xl p-1 shadow-lg shadow-slate-950/50"
      role="radiogroup"
      aria-label="Selector de mapa base"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            title={opt.label}
            onClick={() => onChange(opt.id)}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              active
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{opt.short}</span>
          </button>
        );
      })}
    </div>
  );
}
