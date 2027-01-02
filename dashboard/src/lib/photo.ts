/** Lados que se prueban, del más nítido al que siempre cabe. */
const SIDES = [480, 360, 240];
/** El límite de la base (migración 0008), en caracteres. */
export const MAX_PHOTO = 40_000;
const QUALITIES = [0.8, 0.65, 0.5];

/** Las medidas que caben en `side` sin deformar ni ampliar. */
export function fitWithin(width: number, height: number, side: number) {
  const scale = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Reduce la imagen en el navegador: la original, con su ubicación y demás datos, no sale del dispositivo. */
export async function toPhoto(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const side of SIDES) {
      const canvas = draw(bitmap, side);
      const photo = QUALITIES.map((quality) => canvas.toDataURL('image/jpeg', quality)).find(
        ({ length }) => length <= MAX_PHOTO,
      );
      if (photo) return photo;
    }
  } finally {
    bitmap.close();
  }
  throw new Error('PHOTO_TOO_LARGE');
}

function draw(bitmap: ImageBitmap, side: number) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, side));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('NO_CANVAS');
  // JPEG no tiene transparencia: sin esto, un PNG recortado saldría sobre negro.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}
