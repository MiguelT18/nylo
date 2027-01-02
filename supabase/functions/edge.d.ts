// Lo que Supabase añade al entorno de las funciones y se usa aquí. El resto de
// tipos salen de los comunes, para comprobarlo con el mismo `pnpm typecheck`.
declare namespace Deno {
  const env: { get(name: string): string | undefined };
  function serve(handler: (request: Request) => Response | Promise<Response>): unknown;
  function resolveDns(host: string, type: 'A' | 'AAAA'): Promise<string[]>;
}
