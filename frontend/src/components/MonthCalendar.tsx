import { CalendarDaysIcon } from '@heroicons/react/24/outline';
import type { SolarMetric } from '../types';
import { METRIC_LABELS, MONTHS_ES } from '../utils/layerStyles';

interface MonthCalendarProps {
  activeMonth: number | null;
  metric: SolarMetric;
  onMonthChange: (month: number | null) => void;
  onMetricChange: (metric: SolarMetric) => void;
}

const METRICS: SolarMetric[] = ['maximo', 'promedio', 'acumulado'];

export function MonthCalendar({
  activeMonth,
  metric,
  onMonthChange,
  onMetricChange,
}: MonthCalendarProps) {
  const activeLabel = activeMonth
    ? MONTHS_ES.find((m) => m.value === activeMonth)?.full ?? ''
    : 'Anual (todos los meses)';

  return (
    <section className="rounded-xl border border-slate-700/60 bg-slate-900/55 p-3">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <CalendarDaysIcon className="h-4 w-4 text-amber-400" />
          <h3 className="text-xs font-semibold tracking-wide text-slate-200 uppercase">
            Temporal · Radiación
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onMonthChange(null)}
          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
            activeMonth === null
              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/35'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          Anual
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1" role="group" aria-label="Selector de mes">
        {MONTHS_ES.map((m) => {
          const isSelected = activeMonth === m.value;
          return (
            <button
              key={m.value}
              type="button"
              onClick={() => onMonthChange(isSelected ? null : m.value)}
              title={m.full}
              className={`rounded-lg py-1.5 font-mono text-[11px] font-medium transition ${
                isSelected
                  ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30'
                  : 'bg-slate-950/60 text-slate-300 ring-1 ring-slate-800 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {m.short}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">
            Métrica
          </span>
          <span className="font-mono text-[10px] text-amber-300/90">{activeLabel}</span>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-950/70 p-1 ring-1 ring-slate-800">
          {METRICS.map((key) => {
            const active = metric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onMetricChange(key)}
                className={`rounded-md py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-slate-700 text-amber-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {METRIC_LABELS[key].label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
