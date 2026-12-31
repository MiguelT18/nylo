const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** Sin nombre o domicilio, el párrafo del responsable se cambia entero: nada de huecos a la vista. */
export const nameController = (html: string, values: { name?: string | undefined; address?: string | undefined }, fallback: string) =>
  values.name && values.address
    ? fillPolicy(html, { OWNER_NAME: values.name, OWNER_ADDRESS: values.address })
    : html.replace(/<p>(?:(?!<\/p>)[\s\S])*OWNER_NAME[\s\S]*?<\/p>/, () => `<p>${fallback}</p>`);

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
] as const;

export function missingForProduction(env: Record<string, string | undefined>): string[] {
  return REQUIRED.filter((name) => !env[name]);
}
