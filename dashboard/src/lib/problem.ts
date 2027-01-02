export type LoadProblem = 'expired' | 'offline' | 'failed';

/** Qué contarle a la persona cuando una lectura falla. */
export function problemOf(error: unknown, online = navigator.onLine): LoadProblem {
  const { code, context } = (error ?? {}) as { code?: unknown; context?: { status?: unknown } };
  // El motor de revisión responde 401.
  if (context?.status === 401) return 'expired';
  // PostgREST: token caducado, no válido o ausente.
  if (typeof code === 'string' && /^PGRST30\d$/.test(code)) return 'expired';
  return online ? 'failed' : 'offline';
}
