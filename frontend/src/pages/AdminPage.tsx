import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  CloudArrowUpIcon,
  ExclamationCircleIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { layersApi } from '../api/layers';
import { uploadApi } from '../api/upload';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Toast } from '../components/Toast';
import type { ToastItem } from '../components/Toast';
import type { Category, Layer, UploadLog } from '../types';
import { COLOR_SCHEMES, formatBytes, formatDateEs } from '../utils/layerStyles';

type AdminTab = 'upload' | 'layers' | 'logs';

const ALLOWED_EXTS = ['.geojson', '.json', '.csv', '.xlsx', '.xls'];

export default function AdminPage() {
  const { user, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<AdminTab>('upload');
  const [categories, setCategories] = useState<Category[]>([]);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [logs, setLogs] = useState<UploadLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [uploadCategoryId, setUploadCategoryId] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadSource, setUploadSource] = useState('');
  const [uploadYear, setUploadYear] = useState('');
  const [latColumn, setLatColumn] = useState('');
  const [lonColumn, setLonColumn] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Edit layer modal state
  const [editingLayer, setEditingLayer] = useState<Layer | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editVisible, setEditVisible] = useState(false);
  const [editOpacity, setEditOpacity] = useState(1);
  const [editZIndex, setEditZIndex] = useState(1);
  const [editColorScheme, setEditColorScheme] = useState('YlOrRd');
  const [savingEdit, setSavingEdit] = useState(false);

  // New category modal state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('⚡');
  const [newCatColor, setNewCatColor] = useState('#f59e0b');
  const [savingCat, setSavingCat] = useState(false);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, lyrs, uploadLogs] = await Promise.all([
        layersApi.listCategories(),
        layersApi.listLayers(),
        uploadApi.listLogs(50),
      ]);
      setCategories(cats);
      setLayers(lyrs);
      setLogs(uploadLogs);
      if (cats.length > 0) {
        setUploadCategoryId((prev) => prev || cats[0].id);
      }
    } catch (err) {
      notify(getApiErrorMessage(err, 'No se pudieron cargar los datos de administración.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const validateAndPickFile = (file: File | null) => {
    setUploadError(null);
    setUploadSuccess(null);
    if (!file) return;

    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setUploadError(`Formato no soportado. Permitidos: ${ALLOWED_EXTS.join(', ')}`);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    if (!uploadName.trim()) {
      setUploadName(file.name.replace(/\.(geojson|json|csv|xlsx|xls)$/i, '').replace(/[-_]+/g, ' '));
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    validateAndPickFile(file);
  };

  const isTabularFile = selectedFile
    ? /\.(csv|xlsx|xls)$/i.test(selectedFile.name)
    : false;

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);

    if (!selectedFile) {
      setUploadError('Seleccioná un archivo para subir.');
      return;
    }
    if (!uploadName.trim()) {
      setUploadError('Ingresá un nombre para la capa.');
      return;
    }
    if (!uploadCategoryId) {
      setUploadError('Seleccioná una categoría.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const parsedYear = uploadYear.trim() ? Number(uploadYear) : undefined;
      const created = await uploadApi.uploadLayer(
        {
          file: selectedFile,
          name: uploadName.trim(),
          categoryId: uploadCategoryId,
          description: uploadDescription.trim() || undefined,
          source: uploadSource.trim() || undefined,
          year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : undefined,
          latColumn: latColumn.trim() || undefined,
          lonColumn: lonColumn.trim() || undefined,
        },
        (pct) => setUploadProgress(pct),
      );

      setUploadSuccess(
        `Capa "${created.name}" creada con ${created.featureCount} elementos geográficos.`,
      );
      setSelectedFile(null);
      setUploadName('');
      setUploadDescription('');
      setUploadSource('');
      setUploadYear('');
      setLatColumn('');
      setLonColumn('');
      setUploadProgress(0);
      notify(`Capa "${created.name}" cargada con éxito.`, 'success');
      await loadAll();
    } catch (err) {
      setUploadError(getApiErrorMessage(err, 'No se pudo procesar el archivo.'));
      // Refresh logs so ERROR entry shows immediately
      try {
        const refreshedLogs = await uploadApi.listLogs(50);
        setLogs(refreshedLogs);
      } catch {
        // Ignore secondary failure
      }
    } finally {
      setUploading(false);
    }
  };

  const openEditLayer = (layer: Layer) => {
    setEditingLayer(layer);
    setEditName(layer.name);
    setEditDesc(layer.description ?? '');
    setEditCategoryId(layer.categoryId);
    setEditVisible(layer.visible);
    setEditOpacity(layer.opacity);
    setEditZIndex(layer.zIndex);
    setEditColorScheme(layer.colorScheme || 'YlOrRd');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingLayer) return;
    setSavingEdit(true);
    try {
      const updated = await layersApi.updateLayer(editingLayer.id, {
        name: editName.trim(),
        description: editDesc.trim(),
        categoryId: editCategoryId,
        visible: editVisible,
        opacity: editOpacity,
        zIndex: Math.trunc(editZIndex),
        colorScheme: editColorScheme,
      });
      setLayers((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setEditingLayer(null);
      notify(`Capa "${updated.name}" actualizada.`, 'success');
    } catch (err) {
      notify(getApiErrorMessage(err, 'No se pudo actualizar la capa.'), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteLayer = async (layer: Layer) => {
    if (
      !window.confirm(
        `¿Eliminar la capa "${layer.name}" y su archivo GeoJSON del servidor? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    try {
      await layersApi.deleteLayer(layer.id, true);
      setLayers((prev) => prev.filter((l) => l.id !== layer.id));
      notify(`Capa "${layer.name}" eliminada.`, 'info');
    } catch (err) {
      notify(getApiErrorMessage(err, 'No se pudo eliminar la capa.'), 'error');
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSavingCat(true);
    try {
      const created = await layersApi.createCategory({
        name: newCatName.trim(),
        icon: newCatIcon.trim() || undefined,
        color: newCatColor,
        order: categories.length + 1,
      });
      setCategories((prev) => [...prev, created]);
      setUploadCategoryId(created.id);
      setNewCatName('');
      setCategoryModalOpen(false);
      notify(`Categoría "${created.name}" creada.`, 'success');
    } catch (err) {
      notify(getApiErrorMessage(err, 'No se pudo crear la categoría.'), 'error');
    } finally {
      setSavingCat(false);
    }
  };

  return (
    <div className="atlas-grid-bg min-h-screen px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Top bar */}
        <header className="hud-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Visor GIS
            </Link>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Panel de Administración · Atlas CLIOPE V2
              </h1>
              <p className="text-xs text-slate-400">
                Sesión: <span className="font-medium text-slate-200">{user?.name}</span> (
                <span className="font-mono text-amber-300">{user?.role}</span>)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-400/50"
            >
              <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
            >
              Cerrar sesión
            </button>
          </div>
        </header>

        {/* Summary stats */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="hud-panel rounded-2xl p-4">
            <p className="text-[11px] font-medium text-slate-400 uppercase">Capas</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white">{layers.length}</p>
          </div>
          <div className="hud-panel rounded-2xl p-4">
            <p className="text-[11px] font-medium text-slate-400 uppercase">Categorías</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-300">{categories.length}</p>
          </div>
          <div className="hud-panel rounded-2xl p-4">
            <p className="text-[11px] font-medium text-slate-400 uppercase">Elementos GIS</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
              {layers.reduce((acc, l) => acc + (l.featureCount ?? 0), 0)}
            </p>
          </div>
          <div className="hud-panel rounded-2xl p-4">
            <p className="text-[11px] font-medium text-slate-400 uppercase">Cargas registradas</p>
            <p className="mt-1 font-mono text-2xl font-bold text-sky-300">{logs.length}</p>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'upload', label: 'Subir nueva capa' },
              { id: 'layers', label: `Gestionar capas (${layers.length})` },
              { id: 'logs', label: `Historial de cargas (${logs.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                  : 'border border-slate-700/70 bg-slate-900/60 text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab: Upload */}
        {tab === 'upload' && (
          <section className="hud-panel animate-hud-in rounded-2xl p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Cargar archivo geográfico o tabular
                </h2>
                <p className="text-xs text-slate-400">
                  Formatos aceptados: <span className="font-mono text-slate-300">.geojson, .json, .csv, .xlsx, .xls</span> (máx. 50 MB).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-amber-400/50"
              >
                <PlusIcon className="h-4 w-4" />
                Nueva categoría
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-5">
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
                  isDragging
                    ? 'border-amber-400 bg-amber-500/10'
                    : selectedFile
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : 'border-slate-700 bg-slate-950/50 hover:border-amber-400/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".geojson,.json,.csv,.xlsx,.xls"
                  className="hidden"
                  onChange={(e) => validateAndPickFile(e.target.files?.[0] ?? null)}
                />
                <CloudArrowUpIcon
                  className={`mx-auto h-10 w-10 ${
                    selectedFile ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
                {selectedFile ? (
                  <div className="mt-3">
                    <p className="text-sm font-semibold text-emerald-200">{selectedFile.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-400">
                      {formatBytes(selectedFile.size)} · Hacé clic para cambiar de archivo
                    </p>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-sm font-medium text-slate-100">
                      Arrastrá tu archivo acá o hacé clic para seleccionarlo
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      GeoJSON FeatureCollection o planillas CSV/Excel con columnas de latitud/longitud
                    </p>
                  </div>
                )}
              </div>

              {uploadError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <ExclamationCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{uploadError}</span>
                </div>
              )}

              {uploadSuccess && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{uploadSuccess}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Nombre de la capa *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={uploadName}
                    onChange={(e) => setUploadName(e.target.value)}
                    placeholder="Ej. Irradiación solar Enero"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Categoría *
                  </label>
                  <select
                    required
                    value={uploadCategoryId}
                    onChange={(e) => setUploadCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Año (opcional)
                  </label>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={uploadYear}
                    onChange={(e) => setUploadYear(e.target.value)}
                    placeholder="2026"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Descripción (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                    placeholder="Detalle metodológico o alcance territorial"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Fuente (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={uploadSource}
                    onChange={(e) => setUploadSource(e.target.value)}
                    placeholder="Ej. CLIOPE / UTN FRM"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className={isTabularFile ? 'rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 sm:col-span-2 lg:col-span-3' : 'sm:col-span-2 lg:col-span-3'}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Columna de latitud {isTabularFile ? '(recomendado si no es lat/latitud/y)' : '(solo CSV/Excel)'}
                      </label>
                      <input
                        type="text"
                        value={latColumn}
                        onChange={(e) => setLatColumn(e.target.value)}
                        placeholder="lat / latitud"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Columna de longitud {isTabularFile ? '(recomendado si no es lon/longitud/x)' : '(solo CSV/Excel)'}
                      </label>
                      <input
                        type="text"
                        value={lonColumn}
                        onChange={(e) => setLonColumn(e.target.value)}
                        placeholder="lon / longitud"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {uploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Subiendo y procesando capa...</span>
                    <span className="font-mono">{uploadProgress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CloudArrowUpIcon className="h-4 w-4" />
                  {uploading ? 'Procesando...' : 'Subir y publicar capa'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Tab: Layers CRUD */}
        {tab === 'layers' && (
          <section className="hud-panel animate-hud-in overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 bg-slate-900/70 text-[11px] text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">Capa</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Elementos</th>
                    <th className="px-4 py-3">Visible</th>
                    <th className="px-4 py-3">Opacidad</th>
                    <th className="px-4 py-3">zIndex</th>
                    <th className="px-4 py-3">Esquema</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {layers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                        No hay capas registradas todavía.
                      </td>
                    </tr>
                  ) : (
                    layers.map((layer) => (
                      <tr key={layer.id} className="hover:bg-slate-800/35">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-100">{layer.name}</p>
                          <p className="max-w-xs truncate text-[11px] text-slate-400">
                            {layer.description || layer.slug}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              backgroundColor: `${layer.category?.color ?? '#f59e0b'}22`,
                              color: layer.category?.color ?? '#fcd34d',
                            }}
                          >
                            {layer.category?.icon} {layer.category?.name}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300">
                          {layer.featureCount}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              layer.visible
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {layer.visible ? 'SÍ' : 'NO'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300">
                          {Math.round(layer.opacity * 100)}%
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300">{layer.zIndex}</td>
                        <td className="px-4 py-3 font-mono text-slate-300">
                          {layer.colorScheme}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditLayer(layer)}
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:border-amber-400/50 hover:text-amber-300"
                              title="Editar capa"
                            >
                              <PencilSquareIcon className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLayer(layer)}
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 transition hover:border-rose-400/50 hover:text-rose-300"
                              title="Eliminar capa"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab: Upload logs */}
        {tab === 'logs' && (
          <section className="hud-panel animate-hud-in overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 bg-slate-900/70 text-[11px] text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Archivo</th>
                    <th className="px-4 py-3">Tipo / Tamaño</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Elementos</th>
                    <th className="px-4 py-3">Usuario</th>
                    <th className="px-4 py-3">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        Sin registros de carga todavía.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/35">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-400">
                          {formatDateEs(log.uploadedAt)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-100">{log.fileName}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-300">
                          {log.fileType.toUpperCase()} · {formatBytes(log.fileSize)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              log.status === 'SUCCESS'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {log.status === 'SUCCESS' ? 'ÉXITO' : 'ERROR'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300">
                          {log.featuresCount ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {log.user?.name ?? '—'}
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-[11px] text-slate-400">
                          {log.errorMessage || (log.generatedLayerId ? `ID: ${log.generatedLayerId.slice(0, 8)}…` : 'OK')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* Edit layer dialog */}
      <Transition appear show={Boolean(editingLayer)} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => setEditingLayer(null)}>
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-150"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-100"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm" />
          </TransitionChild>

          <div className="fixed inset-0 overflow-y-auto p-4">
            <div className="flex min-h-full items-center justify-center">
              <DialogPanel className="hud-panel w-full max-w-lg rounded-2xl p-5">
                <div className="mb-4 flex items-center justify-between border-b border-slate-700/60 pb-3">
                  <DialogTitle className="text-sm font-semibold text-white">
                    Editar capa
                  </DialogTitle>
                  <button
                    type="button"
                    onClick={() => setEditingLayer(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
                  <div>
                    <label className="mb-1 block text-slate-300">Nombre</label>
                    <input
                      type="text"
                      required
                      maxLength={150}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-300">Descripción</label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-slate-300">Categoría</label>
                      <select
                        value={editCategoryId}
                        onChange={(e) => setEditCategoryId(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-300">Esquema de color</label>
                      <select
                        value={editColorScheme}
                        onChange={(e) => setEditColorScheme(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                      >
                        {Object.entries(COLOR_SCHEMES).map(([key, scheme]) => (
                          <option key={key} value={key}>
                            {scheme.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-slate-300">
                        Opacidad por defecto ({Math.round(editOpacity * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={editOpacity}
                        onChange={(e) => setEditOpacity(Number(e.target.value))}
                        className="atlas-range mt-2 w-full"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-300">Orden (zIndex)</label>
                      <input
                        type="number"
                        value={editZIndex}
                        onChange={(e) => setEditZIndex(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={editVisible}
                      onChange={(e) => setEditVisible(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-amber-500"
                    />
                    Visible por defecto al abrir el mapa
                  </label>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingLayer(null)}
                      className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="rounded-xl bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      {savingEdit ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                  </div>
                </form>
              </DialogPanel>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* New category dialog */}
      <Transition appear show={categoryModalOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => setCategoryModalOpen(false)}>
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-150"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-100"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm" />
          </TransitionChild>

          <div className="fixed inset-0 overflow-y-auto p-4">
            <div className="flex min-h-full items-center justify-center">
              <DialogPanel className="hud-panel w-full max-w-sm rounded-2xl p-5">
                <div className="mb-4 flex items-center justify-between border-b border-slate-700/60 pb-3">
                  <DialogTitle className="text-sm font-semibold text-white">
                    Nueva categoría
                  </DialogTitle>
                  <button
                    type="button"
                    onClick={() => setCategoryModalOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleCreateCategory} className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block text-slate-300">Nombre</label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Ej. Redes Eléctricas"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-slate-300">Ícono (emoji)</label>
                      <input
                        type="text"
                        maxLength={20}
                        value={newCatIcon}
                        onChange={(e) => setNewCatIcon(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-300">Color</label>
                      <input
                        type="color"
                        value={newCatColor}
                        onChange={(e) => setNewCatColor(e.target.value)}
                        className="h-9 w-full cursor-pointer rounded-xl border border-slate-700 bg-slate-950/70 p-1"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setCategoryModalOpen(false)}
                      className="rounded-xl border border-slate-700 px-3 py-2 text-slate-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingCat}
                      className="rounded-xl bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      {savingCat ? 'Creando...' : 'Crear'}
                    </button>
                  </div>
                </form>
              </DialogPanel>
            </div>
          </div>
        </Dialog>
      </Transition>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
