import type { Monitor } from '../lib/monitors.ts';
import { Icon } from './Icon.tsx';

type Look = Pick<Monitor, 'photo' | 'alertRule'>;

/** La foto del producto o, sin ella, un icono de lo que se vigila. El nombre va siempre al lado: no se anuncia. */
export const Photo = ({ photo, alertRule }: Look) =>
  photo ? (
    <img className="photo" src={photo} alt="" width={192} height={192} decoding="async" />
  ) : (
    <span className="tile photo">
      <Icon name={alertRule === 'STOCK' ? 'box' : 'tag'} />
    </span>
  );
