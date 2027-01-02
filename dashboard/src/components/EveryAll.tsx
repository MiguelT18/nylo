import { getPlanLimits, type IntervalHours } from '@nylo/shared';
import { useId, useState } from 'react';
import type { Translate } from '../i18n/index.ts';
import { INTERVALS, planWith, previousIntervals } from '../lib/intervals.ts';
import { type Actions, manageProblem } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { Icon } from './Icon.tsx';
import { Plan } from './Plan.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  plan: string;
  monitors: Monitor[];
  actions: Actions;
}

/** La frecuencia de todos los productos a la vez. Se aplica al pulsar y se puede deshacer. */
export function EveryAll({ t, plan, monitors, actions }: Props) {
  const id = useId();
  const [busy, setBusy] = useState<IntervalHours | null>(null);
  const allowed = getPlanLimits(plan).allowedIntervals;
  const first = monitors[0]?.intervalHours;
  const shared = monitors.every(({ intervalHours }) => intervalHours === first) ? first : null;

  const undo = async (previous: Map<IntervalHours, string[]>) => {
    try {
      for (const [hours, ids] of previous) await actions.updateIntervals(ids, hours);
      toast(t('products.undone'));
    } catch (error) {
      toast(t(manageProblem(error)), 'error');
    }
    await actions.refresh();
  };

  const apply = async (hours: IntervalHours) => {
    const previous = previousIntervals(monitors, hours);
    if (busy || previous.size === 0) return;
    setBusy(hours);
    try {
      await actions.updateIntervals([...previous.values()].flat(), hours);
      await actions.refresh();
      toast(t('products.everyAllDone', { hours }), 'ok', {
        text: t('products.undo'),
        act: () => void undo(previous),
      });
    } catch (error) {
      toast(t(manageProblem(error)), 'error');
    }
    setBusy(null);
  };

  return (
    <section className="panel every-all" aria-labelledby={id}>
      <div>
        <h2 id={id}>
          <Icon name="pending" />
          {t('products.everyAll')}
        </h2>
        {shared === null && <p>{t('products.everyMixed')}</p>}
      </div>
      <fieldset className="cadence" aria-labelledby={id}>
        {INTERVALS.map((hours) => {
          const needs = allowed.includes(hours) ? null : planWith(hours);
          return (
            <button
              key={hours}
              type="button"
              aria-pressed={hours === shared}
              aria-disabled={busy !== null}
              aria-busy={hours === busy}
              disabled={Boolean(needs)}
              onClick={() => void apply(hours)}
            >
              <span>
                {hours === shared && <Icon name="ok" />}
                {t('products.hours', { hours })}
              </span>
              {needs && (
                <small>
                  <Plan tier={needs}>{t('products.fromPlan', { plan: t(`plans.name.${needs}`) })}</Plan>
                </small>
              )}
            </button>
          );
        })}
      </fieldset>
    </section>
  );
}
