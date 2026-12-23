import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon,
  EnvelopeIcon,
  ExclamationCircleIcon,
  LockClosedIcon,
  MapIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';

type AuthMode = 'login' | 'register';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register, isAuthenticated, user, logout } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        if (name.trim().length < 2) {
          setError('El nombre debe tener al menos 2 caracteres.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setError('La contraseña debe tener al menos 6 caracteres.');
          setSubmitting(false);
          return;
        }
        await register(name.trim(), email.trim(), password);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'No se pudo completar la autenticación.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (isAuthenticated && user) {
    return (
      <div className="atlas-grid-bg flex min-h-screen items-center justify-center p-4">
        <div className="hud-panel animate-hud-in w-full max-w-md rounded-2xl p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/30">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Sesión activa</h1>
              <p className="text-sm text-slate-400">Atlas CLIOPE V2</p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-900/60 p-4 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Nombre</span>
              <span className="font-medium text-slate-100">{user.name}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Correo</span>
              <span className="font-mono text-xs text-slate-200">{user.email}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Rol</span>
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-medium text-amber-300 ring-1 ring-amber-400/25">
                {user.role}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              to="/"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <MapIcon className="h-4 w-4" />
              Ir al mapa
            </Link>
            {(user.role === 'ADMIN' || user.role === 'SUPERADMIN') && (
              <Link
                to="/admin"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-600/70 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                Panel Admin
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="mt-3 w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="atlas-grid-bg relative flex min-h-screen flex-col items-center justify-center p-4">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-700/70 bg-slate-900/70 px-4 py-1.5 text-xs font-medium text-slate-300 backdrop-blur transition hover:border-amber-400/50 hover:text-amber-300"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Volver al visor GIS
      </Link>

      <div className="hud-panel animate-hud-in w-full max-w-md overflow-hidden rounded-2xl">
        <div className="border-b border-slate-700/60 bg-slate-900/50 px-7 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-lg shadow-amber-500/20">
              <MapIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Atlas CLIOPE V2
              </h1>
              <p className="text-xs text-slate-400">
                Energías Renovables de Mendoza · Acceso
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-950/70 p-1 ring-1 ring-slate-700/60">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'login'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'register'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Registrarse
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-7 py-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <ExclamationCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Nombre completo
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Ana González"
                  autoComplete="name"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2.5 pr-3 pl-9 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <EnvelopeIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@mendoza.gob.ar"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2.5 pr-3 pl-9 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Contraseña
            </label>
            <div className="relative">
              <LockClosedIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : '••••••••'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2.5 pr-3 pl-9 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? mode === 'login'
                ? 'Ingresando...'
                : 'Creando cuenta...'
              : mode === 'login'
                ? 'Ingresar al Atlas'
                : 'Crear cuenta'}
          </button>

          <p className="pt-1 text-center text-[11px] leading-relaxed text-slate-500">
            Al iniciar sesión podés guardar vistas, importar/exportar configuraciones{' '}
            <span className="font-mono text-slate-400">.atlas.json</span> y generar
            exportaciones PNG/PDF.
          </p>
        </form>
      </div>
    </div>
  );
}
