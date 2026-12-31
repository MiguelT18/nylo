export type LoadProblem = 'expired' | 'offline' | 'failed';

/** Qué contarle a la persona cuando una lectura falla. */
export function problemOf(error: unknown, online = navigator.onLine): LoadProblem {
  const { code } = (error ?? {}) as { code?: unknown };
  // PostgREST: token caducado, no válido o ausente.
  if (typeof code === 'string' && /^PGRST30\d$/.test(code)) return 'expired';
  return online ? 'failed' : 'offline';
}
