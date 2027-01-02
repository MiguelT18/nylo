import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef } from 'react';
import type { Translate } from '../i18n/index.ts';
import { Icon } from './Icon.tsx';

export interface DialogHandle {
  /** Cierra con su animación. */
  close(): void;
}

interface Props {
  t: Translate;
  ref: Ref<DialogHandle>;
  labelledBy: string;
  /** Qué hacer cuando la persona quiere salir, si no es cerrar sin más. */
  onDismiss?: (() => void) | undefined;
  /** Cuando ya no se ve. */
  onClosed: () => void;
  children: ReactNode;
}

/** Espera a que termine la animación de salida y entonces cierra de verdad. */
async function leave(dialog: HTMLDialogElement) {
  if (dialog.hasAttribute('data-closing')) return;
  dialog.setAttribute('data-closing', '');
  await Promise.race([
    Promise.allSettled(dialog.getAnimations().map(({ finished }) => finished)),
    new Promise((resolve) => setTimeout(resolve, 600)),
  ]);
  dialog.close();
}

/** Un modal que se cierra con Esc, con el botón o pulsando fuera. */
export function Dialog({ t, ref, labelledBy, onDismiss, onClosed, children }: Props) {
  const element = useRef<HTMLDialogElement>(null);
  const close = () => {
    if (element.current) void leave(element.current);
  };
  useImperativeHandle(ref, () => ({ close }));
  const dismiss = onDismiss ?? close;
  const latest = useRef(dismiss);
  useEffect(() => {
    latest.current = dismiss;
  });

  useEffect(() => {
    const dialog = element.current;
    if (!dialog) return;
    dialog.showModal();
    // En el título y no en el primer campo: en el móvil se abriría el teclado.
    dialog.querySelector('h1')?.focus();

    // Safari aún no conoce `closedby`. Se pide pulsar y soltar fuera: seleccionar texto y salirse no cierra.
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const outside = ({ clientX, clientY }: PointerEvent) => {
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      return clientX < left || clientX > right || clientY < top || clientY > bottom;
    };
    let pressed = false;
    const down = (event: PointerEvent) => {
      pressed = outside(event);
    };
    const up = (event: PointerEvent) => {
      if (pressed && outside(event)) latest.current();
    };
    dialog.addEventListener('pointerdown', down);
    dialog.addEventListener('pointerup', up);
    return () => {
      dialog.removeEventListener('pointerdown', down);
      dialog.removeEventListener('pointerup', up);
    };
  }, []);

  return (
    <dialog
      ref={element}
      className="dialog"
      closedby="any"
      aria-labelledby={labelledBy}
      onKeyDown={(event) => {
        // Chrome deja parar el primer Esc, pero cierra con el segundo aunque haya cambios sin guardar.
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        dismiss();
      }}
      onCancel={(event) => {
        // Cerrar el explorador de archivos sin elegir nada también emite `cancel`, y sube hasta aquí.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        dismiss();
      }}
      onClose={onClosed}
    >
      {children}
      <button className="dismiss" type="button" onClick={dismiss}>
        <Icon name="close" />
        <span className="visually-hidden">{t('products.close')}</span>
      </button>
    </dialog>
  );
}
