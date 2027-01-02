import { getPlanLimits, type IntervalHours, type Locale, PLAN_LIMITS, type PlanTier } from '@nylo/shared';
import { type ChangeEvent, type SubmitEvent, useId, useRef, useState } from 'react';
import type { Key, Translate } from '../i18n/index.ts';
import { restoreFocus } from '../lib/focus.ts';
import { type Actions, manageProblem, type Patch, patchOf } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { toPhoto } from '../lib/photo.ts';
import { Dialog, type DialogHandle } from './Dialog.tsx';
import { Icon } from './Icon.tsx';
import { Photo } from './Photo.tsx';
import { Plan } from './Plan.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  language: Locale;
  plan: string;
  monitor: Monitor;
  actions: Actions;
  /** Después de eliminarlo, si hay que salir de la página. */
  onRemoved?: () => void;
}

const INTERVALS: IntervalHours[] = [24, 6, 1];
const PLANS = Object.keys(PLAN_LIMITS) as PlanTier[];
const planWith = (hours: IntervalHours) => PLANS.find((plan) => PLAN_LIMITS[plan].allowedIntervals.includes(hours));

/** El botón «Editar» y su diálogo. */
export function EditProduct(props: Props) {
  const [open, setOpen] = useState(false);
  const { t, monitor, actions, onRemoved } = props;
  const button = `edit-${monitor.id}`;

  const finish = async (done: Key | null) => {
    setOpen(false);
    if (!done) return;
    toast(t(done));
    if (done === 'products.deleted') onRemoved?.();
    await actions.refresh();
    restoreFocus(button);
  };

  return (
    <>
      <button id={button} className="button button-quiet" type="button" onClick={() => setOpen(true)}>
        <Icon name="edit" />
        {t('products.edit')}
        <span className="visually-hidden">{monitor.title}</span>
      </button>
      {open && <EditDialog {...props} onClosed={finish} />}
    </>
  );
}

function EditDialog({ t, plan, monitor, actions, onClosed }: Props & { onClosed: (done: Key | null) => void }) {
  const dialog = useRef<DialogHandle>(null);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<Key | null>(null);
  const id = useId();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(monitor.photo);
  const allowed = getPlanLimits(plan).allowedIntervals;
  const paused = monitor.status === 'PAUSED';

  const run = async (action: () => Promise<Key | null>) => {
    setBusy(true);
    setProblem(null);
    try {
      done.current = await action();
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
      photo,
      ...(status && { status }),
    });
    void run(async () => {
      if (Object.keys(patch).length === 0) return null;
      await actions.update(monitor.id, patch);
      if (!patch.status) return 'products.saved';
      return patch.status === 'PAUSED' ? 'products.pausedDone' : 'products.resumedDone';
    });
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    save();
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      setPhoto(await toPhoto(file));
      setProblem(null);
    } catch {
      setProblem('products.photoBad');
    }
    // Para poder elegir otra vez el mismo archivo.
    input.value = '';
  };

  const clearPhoto = () => {
    setPhoto(null);
    // El botón desaparece: el foco pasa al de subir otra.
    picker.current?.focus();
  };

  const remove = () =>
    run(async () => {
      await actions.remove(monitor.id);
      return 'products.deleted';
    });

  const alert = <p role="alert">{problem && t(problem)}</p>;

  return (
    <Dialog t={t} ref={dialog} labelledBy={id} onClosed={() => onClosed(done.current)}>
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
              <Icon name="trash" />
              {t('monitors.delete')}
            </button>
          </div>
        </>
      ) : (
        <form ref={form} onSubmit={submit}>
          <h1 id={id} tabIndex={-1}>
            {t('products.editTitle')}
          </h1>
          <div className="picker">
            <Photo photo={photo} alertRule={monitor.alertRule} />
            <div>
              <div className="picker-actions">
                <label className="button button-quiet">
                  <Icon name="camera" />
                  {t(photo ? 'products.photoChange' : 'products.photoAdd')}
                  <input className="visually-hidden" type="file" accept="image/*" ref={picker} onChange={choose} />
                </label>
                {photo && (
                  <button className="link" type="button" onClick={clearPhoto}>
                    {t('products.photoRemove')}
                  </button>
                )}
              </div>
              <p>{t('products.photoHelp')}</p>
            </div>
          </div>
          <label>
            {t('monitors.titleLabel')}
            <input name="title" defaultValue={monitor.title} required pattern=".*\S.*" maxLength={200} autoComplete="off" />
          </label>
          <fieldset>
            <legend>{t('monitors.interval')}</legend>
            <div className="options">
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
                    {needs && (
                      <small>
                        <Plan tier={needs}>{t('products.fromPlan', { plan: t(`plans.name.${needs}`) })}</Plan>
                      </small>
                    )}
                  </label>
                );
              })}
            </div>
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
              <Icon name={paused ? 'play' : 'paused'} />
              {t(paused ? 'monitors.resume' : 'monitors.pause')}
            </button>
            <p>{t(paused ? 'products.resumeHelp' : 'products.pauseHelp')}</p>
            <button className="link link-danger" type="button" disabled={busy} onClick={() => setDeleting(true)}>
              <Icon name="trash" />
              {t('monitors.delete')}
            </button>
            <p>{t('products.deleteHelp')}</p>
          </div>
        </form>
      )}
    </Dialog>
  );
}
