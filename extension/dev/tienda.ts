import type { PlanTier } from '@nylo/shared';
import { translator } from '../src/i18n/index.ts';
import { openPicker } from '../src/content/picker.ts';

// Solo en desarrollo: el selector sobre una tienda inventada, sin guardar nada.
// `?lang=en`, `?plan=FREE`, `?reselect` y `?fail` enseñan las demás variantes.
const query = new URLSearchParams(location.search);
const language = query.get('lang') === 'en' ? 'en' : 'es';

const start = () =>
  openPicker({
    t: translator(language),
    language,
    plan: (query.get('plan') ?? 'AGENCY') as PlanTier,
    monitorId: query.has('reselect') ? 'ejemplo' : null,
    save: async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      return query.has('fail') ? 'errors.NOT_SAVED' : null;
    },
  });

const again = document.createElement('button');
again.textContent = 'Abrir el selector';
again.addEventListener('click', start);
document.body.prepend(again);
start();
