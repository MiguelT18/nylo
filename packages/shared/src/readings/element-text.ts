/** Lo que se usa de un nodo del DOM: sirve el del navegador y el de un analizador de HTML. */
export interface MarkupNode {
  readonly nodeType: number;
  readonly nodeValue: string | null;
  readonly localName?: string;
  /** Como llama `domhandler` a `localName`. */
  readonly name?: string;
  /** El analizador de HTML no lo pone en los comentarios. */
  readonly childNodes?: ArrayLike<MarkupNode>;
}

export interface ElementText {
  text: string;
  /** «15» y «99» en piezas contiguas y sin coma: puede ser 15,99 y no se adivina. */
  split: boolean;
}

const TEXT = 3;
const IGNORED = new Set(['script', 'style', 'noscript', 'template', 'svg']);
const BLOCK = /^(?:address|article|br|dd|div|dl|dt|h[1-6]|hr|li|ol|p|section|table|td|th|tr|ul)$/;
const STRUCK = /^(?:del|s|strike)$/;

/**
 * El texto de un elemento tal como lo lee Nylo, al elegirlo y en cada revisión.
 * Separa lo que la tienda pinta separado: sin esto, `<b>15</b><sup>99</sup>` se
 * leería 1599.
 */
export function elementText(root: MarkupNode): ElementText {
  let text = '';
  let split = false;
  let boundary = false;
  let struck = false;

  const walk = (node: MarkupNode) => {
    if (node.nodeType === TEXT) {
      const piece = node.nodeValue ?? '';
      if (boundary && /\d\s*$/.test(text) && /^\s*\d/.test(piece)) {
        if (!struck && /^\s*\d{2}\s*$/.test(piece)) split = true;
        text += '\n';
      }
      if (piece.trim() !== '') boundary = struck = false;
      text += piece;
      return;
    }
    const name = node.localName ?? node.name ?? '';
    if (IGNORED.has(name)) return;
    boundary = true;
    if (STRUCK.test(name)) struck = true;
    const block = BLOCK.test(name);
    if (block) text += '\n';
    for (const child of Array.from(node.childNodes ?? [])) walk(child);
    if (block) text += '\n';
    boundary = true;
    if (STRUCK.test(name)) struck = true;
  };
  walk(root);

  return { text: text.replace(/[ \t\r\f]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(), split };
}
