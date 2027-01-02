const PART = String.raw`(?=[\w#.[:])[\w-]*(?:#[\w-]+|\.[\w-]+|\[[\w-]+="[^"\\]*"\]|:nth-of-type\(\d{1,4}\))*`;
const KNOWN_SHAPE = new RegExp(`^${PART}(?: ${PART}|(?: > ${PART})+)?$`);

/**
 * Si es un selector de los que escribe el selector visual. El motor lee a muchas
 * personas a la vez, y uno hecho a mano para ser lento las pararía a todas.
 */
export const isPlainSelector = (selector: string): boolean => selector.length <= 1000 && KNOWN_SHAPE.test(selector);
