import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon.tsx';

interface ConfirmProps {
  id: string;
  title: string;
  name: string;
  help: string;
  stay: string;
  go: string;
  icon: IconName;
  busy?: boolean;
  onStay: () => void;
  onGo: () => void;
  children?: ReactNode;
}

/** La pregunta antes de perder algo, en el sitio del formulario. */
export function Confirm({ id, title, name, help, stay, go, icon, busy = false, onStay, onGo, children }: ConfirmProps) {
  return (
    <div className="confirm">
      <h1 id={id}>{title}</h1>
      <p>
        <strong>{name}</strong>
      </p>
      <p>{help}</p>
      {children}
      <div className="choices">
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- el foco va a la opción que no pierde nada */}
        <button className="button button-quiet" type="button" autoFocus onClick={onStay}>
          {stay}
        </button>
        <button className="button button-danger" type="button" disabled={busy} onClick={onGo}>
          <Icon name={icon} />
          {go}
        </button>
      </div>
    </div>
  );
}
