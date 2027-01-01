import { getPlanLimits, type IntervalHours, type Locale, PLAN_LIMITS, type PlanTier } from '@nylo/shared';
import { type SubmitEvent, useEffect, useId, useRef, useState } from 'react';
import type { Key, Translate } from '../i18n/index.ts';
import { type Actions, manageProblem, type Patch, patchOf } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { Icon } from './Icon.tsx';

interface Props {
  t: Translate;
  language: Locale;
  plan: string;
  monitor: Monitor;
  actions: Actions;
  /** Después de eliminarlo; sin él, el foco pasa al título de la página. */
  onRemoved?: () => void;
}

const INTERVALS: IntervalHours[] = [24, 6, 1];
const PLANS = Object.keys(PLAN_LIMITS) as PlanTier[];
const planWith = (hours: IntervalHours) => PLANS.find((plan) => PLAN_LIMITS[plan].allowedIntervals.includes(hours));

/** El botón «Editar» y su diálogo. */
export function EditProduct(props: Props) {
  const [open, setOpen] = useState(false);
  const { t, monitor } = props;
  return (
    <>
      <button className="button button-quiet edit" type="button" onClick={() => setOpen(true)}>
        <Icon name="edit" />
        {t('products.edit')}
        <span className="visually-hidden">{monitor.title}</span>
      </button>
      {open && <EditDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditDialog({ t, plan, monitor, actions, onRemoved, onClose }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const allowed = getPlanLimits(plan).allowedIntervals;
  const paused = monitor.status === 'PAUSED';

  useEffect(() => {
    dialog.current?.showModal();
    // En el título y no en el primer campo: en el móvil se abriría el teclado.
    dialog.current?.querySelector('h1')?.focus();
  }, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      dialog.current?.close();
    } catch (error) {
      setProblem(manageProblem(error));
      setBusy(false);
    }
  };

  const save = (status?: Patch['status']) => {
    if (!form.current?.reportValidity()) return;
    const data = new FormData(form.current);
    const patch = patchOf(monitor, {
      title: String(data.get('title')).trim(),
      intervalHours: Number(data.get('interval')) as IntervalHours,
      ...(status && { status }),
    });
    void run(async () => {
      if (Object.keys(patch).length > 0) await actions.update(monitor.id, patch);
    });
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    save();
  };

  const remove = () =>
    run(async () => {
      await actions.remove(monitor.id);
      // Mientras el diálogo está abierto, la página no admite el foco.
      dialog.current?.close();
      if (onRemoved) onRemoved();
      else document.querySelector<HTMLElement>('main h1')?.focus();
    });

  const alert = <p role="alert">{problem && t(problem)}</p>;

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby={id} onClose={onClose}>
      {deleting ? (
        <>
          <h1 id={id}>{t('products.deleteTitle')}</h1>
          <p>
            <strong>{monitor.title}</strong>
          </p>
          <p>{t('products.deleteHelp')}</p>
          {alert}
          <div className="choices">
            {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- en una acción sin vuelta atrás, el foco va a la opción segura */}
            <button className="button button-quiet" type="button" autoFocus onClick={() => setDeleting(false)}>
              {t('common.cancel')}
            </button>
            <button className="button button-danger" type="button" disabled={busy} onClick={remove}>
              {t('monitors.delete')}
            </button>
          </div>
        </>
      ) : (
        <form ref={form} onSubmit={submit}>
          <h1 id={id} tabIndex={-1}>
            {t('products.editTitle')}
          </h1>
          <label>
            {t('monitors.titleLabel')}
            <input name="title" defaultValue={monitor.title} required pattern=".*\S.*" maxLength={200} autoComplete="off" />
          </label>
          <fieldset>
            <legend>{t('monitors.interval')}</legend>
            {INTERVALS.map((hours) => {
              const needs = allowed.includes(hours) ? null : planWith(hours);
              return (
                <label key={hours}>
                  <input
                    type="radio"
                    name="interval"
                    value={hours}
                    defaultChecked={hours === monitor.intervalHours}
                    disabled={needs !== null}
                  />
                  {t('monitors.interval.everyHours', { hours })}
                  {needs && <small>{t('products.fromPlan', { plan: t(`plans.name.${needs}`) })}</small>}
                </label>
              );
            })}
          </fieldset>
          {alert}
          <div className="choices">
            <button className="button button-quiet" type="button" onClick={() => dialog.current?.close()}>
              {t('common.cancel')}
            </button>
            <button className="button" type="submit" disabled={busy}>
              {t(busy ? 'products.saving' : 'common.save')}
            </button>
          </div>
          <div className="others">
            <button
              className="link"
              type="button"
              disabled={busy}
              onClick={() => save(paused ? 'ACTIVE' : 'PAUSED')}
            >
              {t(paused ? 'monitors.resume' : 'monitors.pause')}
            </button>
            <p>{t(paused ? 'products.resumeHelp' : 'products.pauseHelp')}</p>
            <button className="link link-danger" type="button" disabled={busy} onClick={() => setDeleting(true)}>
              {t('monitors.delete')}
            </button>
            <p>{t('products.deleteHelp')}</p>
          </div>
        </form>
      )}
    </dialog>
  );
}
