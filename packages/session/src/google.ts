/**
 * Si el proyecto de Supabase tiene Google activado. Hay que preguntarlo antes de
 * ir: con Google apagado, Supabase responde en la pestaña con un error en crudo.
 */
export async function isGoogleOn(url: string, key: string): Promise<boolean> {
  const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { external } = (await response.json()) as { external?: { google?: boolean } };
  return external?.google === true;
}
