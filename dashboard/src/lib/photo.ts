/** Lado mayor guardado: el doble de lo que mide en pantalla la más grande. */
const SIDE = 192;
/** El límite de la base (migración 0008), en caracteres. */
export const MAX_PHOTO = 40_000;
const QUALITIES = [0.85, 0.7, 0.5, 0.3];

/** Las medidas que caben en `side` sin deformar ni ampliar. */
export function fitWithin(width: number, height: number, side = SIDE) {
  const scale = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Reduce la imagen en el navegador: la original, con su ubicación y demás datos, no sale del dispositivo. */
export async function toPhoto(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  Object.assign(canvas, fitWithin(bitmap.width, bitmap.height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('NO_CANVAS');
  // JPEG no tiene transparencia: sin esto, un PNG recortado saldría sobre negro.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const photo = QUALITIES.map((quality) => canvas.toDataURL('image/jpeg', quality)).find(
    ({ length }) => length <= MAX_PHOTO,
  );
  if (!photo) throw new Error('PHOTO_TOO_LARGE');
  return photo;
}
