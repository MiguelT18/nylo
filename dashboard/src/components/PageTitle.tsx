import { useEffect, useRef } from 'react';
import { hasMoved } from '../lib/route.ts';

/** El título de la página, también el de la pestaña. */
export function PageTitle({ app, text }: { app: string; text: string }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${text} | ${app}`;
  }, [app, text]);

  useEffect(() => {
    if (hasMoved()) heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <h1 ref={heading} tabIndex={-1}>
      {text}
    </h1>
  );
}
