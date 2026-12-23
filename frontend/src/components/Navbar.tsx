import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Menu, MenuButton, MenuItem, MenuItems, Transition } from '@headlessui/react';
import {
  ArrowDownTrayIcon,
  ArrowRightStartOnRectangleIcon,
  ArrowUpTrayIcon,
  BookmarkIcon,
  Cog6ToothIcon,
  DocumentArrowDownIcon,
  MapIcon,
  PhotoIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../context/AuthContext';
import type { Layer } from '../types';

interface NavbarProps {
  activeLayers: Layer[];
  onOpenSavedMaps: () => void;
  onTriggerImportJson: () => void;
  onExportCurrentJson: () => void;
  onExportLayerGeoJson: (layer: Layer) => void;
  onExportImage: (format: 'png' | 'pdf') => void;
  exportingFormat: 'png' | 'pdf' | null;
}

export function Navbar({
  activeLayers,
  onOpenSavedMaps,
  onTriggerImportJson,
  onExportCurrentJson,
  onExportLayerGeoJson,
  onExportImage,
  exportingFormat,
}: NavbarProps) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  return (
    <header className="hud-panel flex h-14 items-center justify-between gap-3 rounded-2xl px-3.5 sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 text-slate-950 shadow-lg shadow-amber-500/20">
          <MapIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
            Atlas CLIOPE V2
          </h1>
          <p className="hidden truncate text-[11px] text-slate-400 md:block">
            Plataforma GIS de Energías Renovables · Mendoza
          </p>
        </div>
      </div>

      <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Acciones principales">
        <button
          type="button"
          onClick={onOpenSavedMaps}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-amber-400/50 hover:text-amber-200 sm:px-3"
          title="Mapas guardados"
        >
          <BookmarkIcon className="h-4 w-4 text-amber-400" />
          <span className="hidden lg:inline">Mapas guardados</span>
        </button>

        <Menu as="div" className="relative">
          <MenuButton className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-sky-400/50 hover:text-sky-200 sm:px-3">
            <ArrowDownTrayIcon className="h-4 w-4 text-sky-400" />
            <span className="hidden lg:inline">
              {exportingFormat ? `Exportando ${exportingFormat.toUpperCase()}...` : 'Importar / Exportar'}
            </span>
          </MenuButton>

          <Transition
            as={Fragment}
            enter="transition ease-out duration-120"
            enterFrom="opacity-0 scale-95 -translate-y-1"
            enterTo="opacity-100 scale-100 translate-y-0"
            leave="transition ease-in duration-90"
            leaveFrom="opacity-100 scale-100 translate-y-0"
            leaveTo="opacity-0 scale-95 -translate-y-1"
          >
            <MenuItems className="hud-panel absolute right-0 z-50 mt-2 w-64 origin-top-right divide-y divide-slate-800/80 overflow-hidden rounded-2xl p-1.5 text-xs shadow-2xl focus:outline-none">
              <div className="space-y-0.5 pb-1.5">
                <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  Configuración .atlas.json
                </p>
                <MenuItem>
                  {({ focus }) => (
                    <button
                      type="button"
                      onClick={onTriggerImportJson}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 ${
                        focus ? 'bg-slate-800 text-white' : ''
                      }`}
                    >
                      <ArrowUpTrayIcon className="h-4 w-4 text-emerald-400" />
                      Importar .atlas.json
                    </button>
                  )}
                </MenuItem>
                <MenuItem>
                  {({ focus }) => (
                    <button
                      type="button"
                      onClick={onExportCurrentJson}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 ${
                        focus ? 'bg-slate-800 text-white' : ''
                      }`}
                    >
                      <DocumentArrowDownIcon className="h-4 w-4 text-amber-400" />
                      Exportar vista actual (JSON)
                    </button>
                  )}
                </MenuItem>
              </div>

              <div className="space-y-0.5 py-1.5">
                <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  Imagen / Informe
                </p>
                <MenuItem>
                  {({ focus }) => (
                    <button
                      type="button"
                      disabled={Boolean(exportingFormat)}
                      onClick={() => onExportImage('png')}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 disabled:opacity-50 ${
                        focus ? 'bg-slate-800 text-white' : ''
                      }`}
                    >
                      <PhotoIcon className="h-4 w-4 text-sky-400" />
                      Exportar mapa como PNG
                    </button>
                  )}
                </MenuItem>
                <MenuItem>
                  {({ focus }) => (
                    <button
                      type="button"
                      disabled={Boolean(exportingFormat)}
                      onClick={() => onExportImage('pdf')}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 disabled:opacity-50 ${
                        focus ? 'bg-slate-800 text-white' : ''
                      }`}
                    >
                      <DocumentArrowDownIcon className="h-4 w-4 text-rose-400" />
                      Exportar mapa como PDF
                    </button>
                  )}
                </MenuItem>
              </div>

              <div className="space-y-0.5 pt-1.5">
                <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  Descargar GeoJSON de capa
                </p>
                {activeLayers.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-[11px] text-slate-500">
                    Activá una capa para descargarla.
                  </p>
                ) : (
                  activeLayers.slice(0, 5).map((layer) => (
                    <MenuItem key={layer.id}>
                      {({ focus }) => (
                        <button
                          type="button"
                          onClick={() => onExportLayerGeoJson(layer)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-200 ${
                            focus ? 'bg-slate-800 text-white' : ''
                          }`}
                        >
                          <ArrowDownTrayIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span className="truncate">{layer.name}</span>
                        </button>
                      )}
                    </MenuItem>
                  ))
                )}
              </div>
            </MenuItems>
          </Transition>
        </Menu>

        {isAdmin && (
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 sm:px-3"
            title="Panel de administración"
          >
            <Cog6ToothIcon className="h-4 w-4" />
            <span className="hidden md:inline">Admin</span>
          </Link>
        )}

        {isAuthenticated && user ? (
          <Menu as="div" className="relative">
            <MenuButton className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:border-slate-500">
              <UserCircleIcon className="h-4 w-4 text-emerald-400" />
              <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
            </MenuButton>
            <Transition
              as={Fragment}
              enter="transition ease-out duration-120"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="transition ease-in duration-90"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <MenuItems className="hud-panel absolute right-0 z-50 mt-2 w-56 rounded-2xl p-1.5 text-xs shadow-2xl focus:outline-none">
                <div className="border-b border-slate-800 px-3 py-2">
                  <p className="truncate font-semibold text-white">{user.name}</p>
                  <p className="truncate font-mono text-[10px] text-slate-400">{user.email}</p>
                  <span className="mt-1 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    {user.role}
                  </span>
                </div>
                <MenuItem>
                  {({ focus }) => (
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className={`mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-rose-300 ${
                        focus ? 'bg-rose-500/15' : ''
                      }`}
                    >
                      <ArrowRightStartOnRectangleIcon className="h-4 w-4" />
                      Cerrar sesión
                    </button>
                  )}
                </MenuItem>
              </MenuItems>
            </Transition>
          </Menu>
        ) : (
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400"
          >
            <UserCircleIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Ingresar</span>
          </Link>
        )}
      </nav>
    </header>
  );
}
