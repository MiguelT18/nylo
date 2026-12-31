const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** Pone en la política los datos del responsable, que no están en el repositorio. */
export const fillPolicy = (html: string, values: Record<string, string>) =>
  Object.entries(values).reduce(
    (text, [mark, value]) => text.replaceAll(mark, () => value.replace(/[&<>"]/g, (char) => ENTITIES[char] ?? char)),
    html,
  );

/** Lo que la landing necesita para publicarse. */
export const REQUIRED = [
  'PUBLIC_SUPABASE_URL',
  'PUBLIC_SUPABASE_ANON_KEY',
  'PUBLIC_LEGAL_NAME',
  'PUBLIC_LEGAL_ADDRESS',
  'PUBLIC_PRIVACY_DATE',
] as const;

export function missingForProduction(env: Record<string, string | undefined>): string[] {
  const missing: string[] = REQUIRED.filter((name) => !env[name]);
  const date = env['PUBLIC_PRIVACY_DATE'];
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) missing.push('PUBLIC_PRIVACY_DATE (AAAA-MM-DD)');
  return missing;
}
