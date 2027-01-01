import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';

export function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <section className="notice">
      <p role="alert">
        <Icon name="error" />
        {text}
      </p>
      {children}
    </section>
  );
}
