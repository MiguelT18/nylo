// Llena la cuenta de prueba con productos rotulados «Ejemplo». La dirección es
// fija y local: no puede escribir en producción. Las tiendas son `.test`, un
// dominio que no existe. Entra antes una vez con ese correo en el panel.
//   node scripts/seed-example.ts ana@ejemplo.test PRO
import postgres from 'postgres';
import { examples } from '../dashboard/src/dev/examples.ts';

const [email, plan = 'PRO'] = process.argv.slice(2);
if (!email || !['FREE', 'PRO', 'AGENCY'].includes(plan)) {
  console.error('Uso: node scripts/seed-example.ts <correo> [FREE|PRO|AGENCY]');
  process.exit(1);
}

const HOUR = 3_600_000;
const now = Date.now();
const ago = (hours: number) => new Date(now - hours * HOUR);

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
