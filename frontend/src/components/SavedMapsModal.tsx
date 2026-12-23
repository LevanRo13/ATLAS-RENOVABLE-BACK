import { Fragment, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import {
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  BookmarkIcon,
  ExclamationCircleIcon,
  PlayIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { mapsApi } from '../api/maps';
import { triggerBrowserDownload } from '../api/export';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { MapConfig, SavedMap } from '../types';
import { formatDateEs } from '../utils/layerStyles';

interface SavedMapsModalProps {
  isOpen: boolean;
  onClose: () => void;
  getCurrentConfig: () => MapConfig;
  onLoadMap: (map: SavedMap) => void;
  onTriggerImportJson: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SavedMapsModal({
  isOpen,
  onClose,
  getCurrentConfig,
  onLoadMap,
  onTriggerImportJson,
  onNotify,
}: SavedMapsModalProps) {
  const { isAuthenticated } = useAuth();
  const [maps, setMaps] = useState<SavedMap[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchMaps = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const list = await mapsApi.listMaps();
      setMaps(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'No se pudieron cargar los mapas guardados.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      void fetchMaps();
    }
  }, [isOpen, isAuthenticated]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const config = getCurrentConfig();
      const created = await mapsApi.createMap({
        name: name.trim(),
        description: description.trim() || undefined,
        config,
      });
      setMaps((prev) => [created, ...prev]);
      setName('');
      setDescription('');
      onNotify(`Mapa "${created.name}" guardado correctamente.`, 'success');
    } catch (err) {
      setError(getApiErrorMessage(err, 'No se pudo guardar el mapa.'));
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (map: SavedMap) => {
    try {
      const blob = await mapsApi.exportMap(map.id);
      const safeName = map.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      triggerBrowserDownload(blob, `${safeName || 'atlas-map'}.atlas.json`);
      onNotify(`Exportado ${safeName || 'atlas-map'}.atlas.json`, 'success');
    } catch (err) {
      onNotify(getApiErrorMessage(err, 'No se pudo exportar el mapa.'), 'error');
    }
  };

  const handleDelete = async (map: SavedMap) => {
    if (!window.confirm(`¿Eliminar el mapa guardado "${map.name}"?`)) return;
    try {
      await mapsApi.deleteMap(map.id);
      setMaps((prev) => prev.filter((item) => item.id !== map.id));
      onNotify(`Mapa "${map.name}" eliminado.`, 'info');
    } catch (err) {
      onNotify(getApiErrorMessage(err, 'No se pudo eliminar el mapa.'), 'error');
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto p-4">
          <div className="flex min-h-full items-center justify-center">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-180"
              enterFrom="opacity-0 scale-95 translate-y-2"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-120"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-2"
            >
              <DialogPanel className="hud-panel w-full max-w-2xl overflow-hidden rounded-2xl">
                <div className="flex items-center justify-between border-b border-slate-700/60 px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <BookmarkIcon className="h-5 w-5 text-amber-400" />
                    <DialogTitle className="text-base font-semibold text-white">
                      Mapas guardados
                    </DialogTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onTriggerImportJson();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-400/50"
                    >
                      <ArrowUpTrayIcon className="h-3.5 w-3.5" />
                      Importar JSON
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      aria-label="Cerrar"
                    >
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {!isAuthenticated ? (
                  <div className="px-6 py-10 text-center">
                    <BookmarkIcon className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                    <h3 className="text-sm font-semibold text-slate-100">
                      Iniciá sesión para guardar y administrar vistas
                    </h3>
                    <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                      Guardá el centro, zoom, mapa base, capas activas, opacidades, mes y
                      filtros numéricos en tu cuenta.
                    </p>
                    <Link
                      to="/login"
                      onClick={onClose}
                      className="mt-5 inline-flex items-center rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      Ir a Iniciar sesión
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-5 p-5">
                    <form
                      onSubmit={handleSave}
                      className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4"
                    >
                      <h3 className="mb-3 text-xs font-semibold tracking-wide text-amber-300 uppercase">
                        Guardar vista actual
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          maxLength={150}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Nombre (ej. Radiación solar verano)"
                          className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={500}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Descripción opcional..."
                          className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div className="mt-3 flex justify-end">
                        <button
                          type="submit"
                          disabled={saving || !name.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                        >
                          <BookmarkIcon className="h-4 w-4" />
                          {saving ? 'Guardando...' : 'Guardar vista'}
                        </button>
                      </div>
                    </form>

                    {error && (
                      <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                        <ExclamationCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {loading ? (
                        <p className="py-6 text-center text-xs text-slate-400">
                          Cargando mapas guardados...
                        </p>
                      ) : maps.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-700 py-8 text-center text-xs text-slate-400">
                          Todavía no tenés vistas guardadas.
                        </p>
                      ) : (
                        maps.map((map) => (
                          <div
                            key={map.id}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <h4 className="truncate text-sm font-semibold text-slate-100">
                                {map.name}
                              </h4>
                              {map.description && (
                                <p className="truncate text-xs text-slate-400">
                                  {map.description}
                                </p>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-500">
                                <span>{map.config?.layers?.filter((l) => l.visible).length ?? 0} capas</span>
                                <span>· {map.config?.baseMap ?? 'satellite'}</span>
                                <span>· z{Math.round(map.config?.zoom ?? 7)}</span>
                                <span>· {formatDateEs(map.updatedAt)}</span>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onLoadMap(map);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-xs font-medium text-amber-300 ring-1 ring-amber-400/30 transition hover:bg-amber-500/30"
                              >
                                <PlayIcon className="h-3.5 w-3.5" />
                                Cargar
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExport(map)}
                                title="Exportar .atlas.json"
                                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:border-sky-400/50 hover:text-sky-300"
                              >
                                <ArrowDownTrayIcon className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(map)}
                                title="Eliminar mapa"
                                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 transition hover:border-rose-400/50 hover:text-rose-300"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
