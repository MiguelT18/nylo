import { getPlanLimits, type IntervalHours, PLAN_LIMITS, type PlanTier } from '@nylo/shared';
import { type ChangeEvent, type SubmitEvent, useEffect, useId, useRef, useState } from 'react';
import type { Key, Translate } from '../i18n/index.ts';
import { type Actions, manageProblem, patchOf } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { toPhoto } from '../lib/photo.ts';
import { Confirm } from './Confirm.tsx';
import { Dialog, type DialogHandle } from './Dialog.tsx';
import { Icon } from './Icon.tsx';
import { Photo } from './Photo.tsx';
import { Plan } from './Plan.tsx';

interface Props {
  t: Translate;
  plan: string;
  monitor: Monitor;
  actions: Actions;
  /** Abre a la vez el explorador de archivos. Solo funciona si viene de un clic. */
  pickPhoto?: boolean;
  /** `done`: qué se hizo, o `null` si se salió sin guardar. */
  onClosed: (done: Key | null) => void;
}

const INTERVALS: IntervalHours[] = [24, 6, 1];
const PLANS = Object.keys(PLAN_LIMITS) as PlanTier[];
const planWith = (hours: IntervalHours) => PLANS.find((plan) => PLAN_LIMITS[plan].allowedIntervals.includes(hours));

/** El diálogo para cambiar la foto, el nombre y la frecuencia. */
export function EditDialog({ t, plan, monitor, actions, pickPhoto = false, onClosed }: Props) {
  const dialog = useRef<DialogHandle>(null);
  const done = useRef<Key | null>(null);
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<'edit' | 'discard'>('edit');
  const [draft, setDraft] = useState({ title: monitor.title, intervalHours: monitor.intervalHours });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  // Una sola vez, también con el doble efecto de StrictMode.
  const asked = useRef(false);
  useEffect(() => {
    if (!pickPhoto || asked.current) return;
    asked.current = true;
    picker.current?.click();
  }, [pickPhoto]);
  const [photo, setPhoto] = useState(monitor.photo);
  const allowed = getPlanLimits(plan).allowedIntervals;
  const unsaved =
    draft.title.trim() !== monitor.title || draft.intervalHours !== monitor.intervalHours || photo !== monitor.photo;

  // Cerrar la pestaña tampoco pierde los cambios sin preguntar.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const backToEdit = () => {
    setStep('edit');
    setProblem(null);
    // El formulario sigue oculto hasta que se pinta.
    requestAnimationFrame(() => heading.current?.focus());
  };

  const dismiss = () => {
    if (busy) return;
    if (!unsaved) dialog.current?.close();
    else if (step === 'discard') backToEdit();
    else setStep('discard');
  };

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const patch = patchOf(monitor, { title: draft.title.trim(), intervalHours: draft.intervalHours, photo });
    setBusy(true);
    setProblem(null);
    try {
      if (unsaved) {
        await actions.update(monitor.id, patch);
        done.current = 'products.saved';
      }
      dialog.current?.close();
    } catch (error) {
      setProblem(manageProblem(error));
      setBusy(false);
    }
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

  return (
    <Dialog t={t} ref={dialog} labelledBy={id} onDismiss={dismiss} onClosed={() => onClosed(done.current)}>
      {/* Oculto y no quitado: al volver, lo escrito sigue ahí. */}
      <form onSubmit={submit} hidden={step !== 'edit'}>
        <h1 ref={heading} id={step === 'edit' ? id : undefined} tabIndex={-1}>
          {t('products.editTitle')}
        </h1>
        <div className="picker">
          <label className="swap">
            <Photo photo={photo} alertRule={monitor.alertRule} />
            <span className="veil">
              <Icon name="camera" />
            </span>
            <span className="visually-hidden">{t(photo ? 'products.photoChange' : 'products.photoAdd')}</span>
            <input className="visually-hidden" type="file" accept="image/*" ref={picker} onChange={choose} />
          </label>
          <div>
            <p>{t(photo ? 'products.photoHelp' : 'products.photoAddHelp')}</p>
            {photo && (
              <button className="link" type="button" onClick={clearPhoto}>
                {t('products.photoRemove')}
              </button>
            )}
          </div>
        </div>
        <label>
          {t('monitors.titleLabel')}
          <input name="title" value={draft.title} onChange={({ target }) => setDraft({ ...draft, title: target.value })} required pattern=".*\S.*" maxLength={200} autoComplete="off" />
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
                    checked={hours === draft.intervalHours}
                    onChange={() => setDraft({ ...draft, intervalHours: hours })}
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
        <p role="alert">{problem && t(problem)}</p>
        <div>
          <div className="unsaved" data-shown={unsaved || undefined}>
            <output>
              {unsaved && (
                <span>
                  <Icon name="edit" />
                  {t('products.unsaved')}
                </span>
              )}
            </output>
          </div>
          <div className="choices">
            <button className="button button-quiet" type="button" onClick={dismiss}>
              {t('common.cancel')}
            </button>
            <button className="button" type="submit" disabled={busy}>
              {t(busy ? 'products.saving' : 'common.save')}
            </button>
          </div>
        </div>
      </form>
      {step === 'discard' && (
        <Confirm
          id={id}
          title={t('products.discardTitle')}
          name={monitor.title}
          help={t('products.discardHelp')}
          stay={t('products.keepEditing')}
          go={t('products.discard')}
          icon="close"
          onStay={backToEdit}
          onGo={() => dialog.current?.close()}
        />
      )}
    </Dialog>
  );
}
