import type { Monitor } from '../lib/monitors.ts';
import { Icon } from './Icon.tsx';

/** Con `id`, viaja de una página a otra. */
type Look = Pick<Monitor, 'photo' | 'alertRule'> & { id?: string };

/** La foto del producto o, sin ella, un icono de lo que se vigila. El nombre va siempre al lado: no se anuncia. */
export function Photo({ photo, alertRule, id }: Look) {
  const travels = id && `photo-${id}`;
  return photo ? (
    <img className="photo" src={photo} alt="" width={480} height={480} decoding="async" data-travels={travels} />
  ) : (
    <span className="tile photo" data-travels={travels}>
      <Icon name={alertRule === 'STOCK' ? 'box' : 'tag'} />
    </span>
  );
}
