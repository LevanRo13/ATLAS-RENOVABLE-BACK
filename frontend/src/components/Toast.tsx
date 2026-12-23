import { CheckCircleIcon, ExclamationTriangleIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/react/24/outline';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastItem | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const styles =
    toast.tone === 'success'
      ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
      : toast.tone === 'error'
        ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
        : 'border-sky-500/40 bg-slate-900/95 text-slate-100';

  const Icon =
    toast.tone === 'success'
      ? CheckCircleIcon
      : toast.tone === 'error'
        ? ExclamationTriangleIcon
        : InformationCircleIcon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-hud-in fixed bottom-5 left-1/2 z-[60] flex max-w-md -translate-x-1/2 items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-md ${styles}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-1 rounded p-0.5 opacity-70 hover:opacity-100"
        aria-label="Cerrar aviso"
      >
        <XMarkIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
