// Llena la cuenta de prueba con productos rotulados «Ejemplo». La dirección es
// fija y local: no puede escribir en producción. Las tiendas son `.test`, un
// dominio que no existe. Entra antes una vez con ese correo en el panel.
//   node scripts/seed-example.ts ana@ejemplo.test PRO
import postgres from 'postgres';

const [email, plan = 'PRO'] = process.argv.slice(2);
if (!email || !['FREE', 'PRO', 'AGENCY'].includes(plan)) {
  console.error('Uso: node scripts/seed-example.ts <correo> [FREE|PRO|AGENCY]');
  process.exit(1);
}

const HOUR = 3_600_000;
const now = Date.now();
const ago = (hours: number) => new Date(now - hours * HOUR);

/** `values`: [horas atrás, texto de la tienda], del más antiguo al más reciente. */
interface Example {
  title: string;
  rule: 'ANY' | 'PRICE_DROP' | 'STOCK';
  status: 'ACTIVE' | 'PAUSED' | 'ERROR';
  /** Horas desde la última revisión; `null` si nunca se revisó. */
  checked: number | null;
  retry?: number;
  values: [number, string][];
}

const examples: Example[] = [
  {
    title: 'Ejemplo: teclado mecánico K2',
    rule: 'PRICE_DROP',
    status: 'ACTIVE',
    checked: 0.2,
    values: [[960, '129,00 €'], [790, '119,00 €'], [610, '124,90 €'], [420, '109,00 €'], [250, '114,00 €'], [26, '89,90 €']],
  },
  {
    title: 'Ejemplo: cafetera de goteo con jarra térmica de acero y temporizador',
    rule: 'STOCK',
    status: 'ACTIVE',
    checked: 3,
    values: [[500, 'En stock'], [120, 'Últimas unidades en stock'], [30, 'Agotado']],
  },
  {
    title: 'Ejemplo: monitor 27 pulgadas',
    rule: 'ANY',
    status: 'ACTIVE',
    checked: 5,
    values: [[400, '1.299,00 €'], [200, 'Consultar disponibilidad'], [90, '1.349,00 €']],
  },
  { title: 'Ejemplo: auriculares Aura', rule: 'ANY', status: 'ACTIVE', checked: 1, values: [[300, '59,95 €'], [40, 'Consultar en tienda']] },
  { title: 'Ejemplo: mochila de 30 litros', rule: 'PRICE_DROP', status: 'ERROR', checked: 31, retry: 0.7, values: [[700, '$79.00'], [350, '$72.50']] },
  { title: 'Ejemplo: lámpara de escritorio', rule: 'STOCK', status: 'ERROR', checked: 130, values: [[600, 'En stock']] },
  { title: 'Ejemplo: silla plegable', rule: 'PRICE_DROP', status: 'PAUSED', checked: 340, values: [[800, '49,00 €'], [500, '45,00 €']] },
  { title: 'Ejemplo: botella isotérmica', rule: 'PRICE_DROP', status: 'ACTIVE', checked: null, values: [[0.1, '24,95 €']] },
];

const sql = postgres({ host: '127.0.0.1', port: 54322, database: 'postgres', user: 'postgres', password: 'postgres', max: 1 });

try {
  await sql.begin(async (tx) => {
    const [user] = await tx`update public.users set plan_tier = ${plan} where email = ${email} returning id`;
    if (!user) throw new Error(`No hay ninguna cuenta con ${email}. Entra antes en el panel con ese correo.`);
    await tx`delete from public.monitors where user_id = ${user.id} and title like 'Ejemplo:%'`;

    let free = plan === 'FREE' ? 3 : Infinity;
    for (const [index, { title, rule, status, checked, retry, values }] of examples.entries()) {
      // En `FREE` solo caben tres activos: el resto llega en pausa.
      const shown = status === 'ACTIVE' && free-- <= 0 ? 'PAUSED' : status;
      // Dentro de una transacción las consultas van en fila.
      // oxlint-disable-next-line no-await-in-loop
      const [monitor] = await tx`
        insert into public.monitors
          (user_id, url, title, css_selector, alert_rule, last_value, last_checked_at, interval_hours, status, failed_attempts, retry_at, created_at)
        values
          (${user.id}, ${`https://tienda-ejemplo.test/producto/${index + 1}`}, ${title}, '.precio', ${rule},
           ${values.at(-1)?.[1] ?? ''}, ${checked === null ? null : ago(checked)}, 24, ${shown},
           ${status === 'ERROR' ? (retry ? 1 : 4) : 0}, ${retry ? ago(-retry) : null}, ${ago(1000 + index)})
        returning id`;
      // oxlint-disable-next-line no-await-in-loop
      await tx`insert into public.history ${tx(
        values.map(([hours, value]) => ({ monitor_id: monitor?.id, value, recorded_at: ago(hours) })),
      )}`;
    }
  });
  console.log(`${examples.length} productos de ejemplo en ${email} (${plan})`);
} finally {
  await sql.end();
}
