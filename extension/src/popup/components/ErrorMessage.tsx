import { Icon } from './Icon.tsx';

export function ErrorMessage({ id, text }: { id?: string; text: string }) {
  return (
    <p className="error" id={id} role="alert">
      <Icon name="error" />
      {text}
    </p>
  );
}
