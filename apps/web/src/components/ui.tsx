import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { ApiError } from '../lib/api';

/** Pequenos componentes visuais reaproveitados pelas páginas. */

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-stone-500">
      <span className="size-5 animate-spin rounded-full border-2 border-stone-300 border-t-brand-600" />
      {label}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Algo deu errado.';
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
      <p>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 text-sm font-medium underline">
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
      <p className="text-lg font-medium">{title}</p>
      {children && <div className="mt-3 text-stone-600">{children}</div>}
    </div>
  );
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  const styles =
    variant === 'primary'
      ? 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-stone-300'
      : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 disabled:text-stone-400';
  return (
    <button
      className={`rounded-lg px-4 py-2.5 font-medium transition-colors disabled:cursor-not-allowed ${styles} ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  error,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-stone-700">{label}</span>
      <input
        aria-invalid={Boolean(error)}
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 aria-invalid:border-red-400"
        {...props}
      />
      {error && <span className="mt-1 block text-sm text-red-700">{error}</span>}
    </label>
  );
}

const categoryEmoji: Record<string, string> = {
  cordas: '🎸',
  teclas: '🎹',
  percussao: '🥁',
  sopro: '🎷',
  acessorios: '🎧',
};

/** O catálogo de exemplo não tem fotos: mostramos um ícone por categoria. */
export function ProductImage({
  categorySlug,
  size = 'md',
}: {
  categorySlug: string;
  size?: 'md' | 'lg';
}) {
  return (
    <div
      aria-hidden
      className={`flex items-center justify-center rounded-lg bg-gradient-to-br from-brand-50 to-brand-100 ${
        size === 'lg' ? 'aspect-square text-8xl' : 'aspect-[4/3] text-5xl'
      }`}
    >
      {categoryEmoji[categorySlug] ?? '🎵'}
    </div>
  );
}
