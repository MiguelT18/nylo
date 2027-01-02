import { selectAll, selectOne } from 'css-select';
import { parse } from 'parse5';
import { adapter } from 'parse5-htmlparser2-tree-adapter';
import { elementText, isPlainSelector, type MarkupNode, SHOPIFY_MARKERS } from '../../../../packages/shared/src/index.ts';
import { ReadError } from './fetch-page.ts';

/** La página ya analizada: devuelve el texto que señala un selector. */
export type Page = (selector: string) => string;

const MAX_TEXT = 200;

/**
 * Analiza el HTML como lo haría un navegador, que es donde se eligió el dato: con
 * un analizador más laxo, el mismo selector podría señalar otro elemento.
 */
export function parsePage(html: string): Page {
  const page = parse(html, { treeAdapter: adapter });
  if (selectOne(SHOPIFY_MARKERS, page)) throw new ReadError('SHOPIFY_NOT_ALLOWED', true);

  return (selector) => {
    if (!isPlainSelector(selector)) throw new ReadError('SELECTOR_NOT_ALLOWED', true);
    const found = selectAll(selector, page).map((element) => elementText(element as unknown as MarkupNode));
    const [first] = found;
    if (!first || first.text === '') throw new ReadError('VALUE_NOT_FOUND');
    // Al elegirlo señalaba un solo dato. Si ahora hay varios distintos, no se adivina cuál es.
    if (found.some(({ text }) => text !== first.text)) throw new ReadError('SEVERAL_VALUES');
    if (first.split || first.text.length > MAX_TEXT) throw new ReadError('VALUE_NOT_CLEAR');
    return first.text;
  };
}
