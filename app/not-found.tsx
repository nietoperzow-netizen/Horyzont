import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[var(--canvas-bg)] text-[var(--text-primary)] font-mono">
      <h2 className="text-xl font-bold mb-2">404 — Strona nie znaleziona</h2>
      <p className="text-xs text-[var(--text-muted)] mb-4">Szukany zasób nie istnieje w systemie Horyzont.</p>
      <Link
        href="/"
        className="px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-xs font-medium hover:opacity-90"
      >
        Powrót do mapy
      </Link>
    </div>
  );
}
