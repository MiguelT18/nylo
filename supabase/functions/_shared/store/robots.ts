// Lo que cada tienda permite leer a los robots (RFC 9309).

const NAME = 'nylobot';

interface Rule {
  allow: boolean;
  path: string;
}

/** La misma dirección se puede escribir con y sin codificar: `/café` y `/caf%C3%A9`. */
const normalize = (path: string) =>
  path
    .replace(/[^\u0021-\u007E]/gu, (char) => (/\p{Surrogate}/u.test(char) ? '' : encodeURIComponent(char)))
    .replace(/%[\da-f]{2}/gi, (code) => {
      const char = String.fromCharCode(Number.parseInt(code.slice(1), 16));
      return /[\w.~-]/.test(char) ? char : code.toUpperCase();
    });

/** Las reglas para Nylo: las de su nombre y, si no hay, las de todos. */
function rulesOf(text: string): Rule[] {
  const named: Rule[] = [];
  const general: Rule[] = [];
  let hasName = false;
  let agents: string[] = [];
  let open = false;

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*/, '');
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === 'user-agent') {
      // Varios nombres seguidos comparten las reglas que vienen después.
      if (!open) agents = [];
      open = true;
      const agent = value.startsWith('*') ? '*' : (/^[a-z_-]+/i.exec(value)?.[0].toLowerCase() ?? '');
      agents.push(agent);
      hasName ||= agent === NAME;
    } else if (field === 'allow' || field === 'disallow') {
      open = false;
      if (value === '') continue;
      const rule = { allow: field === 'allow', path: normalize(value) };
      if (agents.includes(NAME)) named.push(rule);
      if (agents.includes('*')) general.push(rule);
    }
  }
  return hasName ? named : general;
}

/** `*` es cualquier texto y `$`, el final. Sin expresiones regulares: las reglas son ajenas y podrían bloquear el motor. */
function matches(path: string, rule: string): boolean {
  const ends = rule.endsWith('$');
  const [first = '', ...rest] = (ends ? rule.slice(0, -1) : rule).split('*');
  if (!path.startsWith(first)) return false;
  let position = first.length;
  const last = ends ? rest.pop() : undefined;
  for (const part of rest) {
    const found = path.indexOf(part, position);
    if (found === -1) return false;
    position = found + part.length;
  }
  if (!ends) return true;
  return last === undefined ? position === path.length : path.length - last.length >= position && path.endsWith(last);
}

/** Manda la regla más larga que coincide y, si empatan, la que permite. */
export function isAllowed(robots: string, url: string): boolean {
  const { pathname, search } = new URL(url);
  const path = normalize(pathname + search);
  let best: Rule | undefined;
  for (const rule of rulesOf(robots)) {
    if (!matches(path, rule.path)) continue;
    const longer = rule.path.length - (best?.path.length ?? -1);
    if (longer > 0 || (longer === 0 && rule.allow)) best = rule;
  }
  return best?.allow ?? true;
}
