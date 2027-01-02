const PATHS = {
  ok: 'M4 12l5 5L20 6',
  paused: 'M8 5v14M16 5v14',
  error: 'M12 3l10 18H2zM12 10v5M12 18v.1',
  pending: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  target: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  leave: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',
  sprout: 'M12 21v-9M12 12c0-5-3-7-8-7 0 5 3 7 8 7zM12 15c0-4 3-6 8-6 0 4-3 6-8 6z',
  bolt: 'M13 3L5 13h6l-1 8 9-11h-6z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
} as const;

export type IconName = keyof typeof PATHS;

/** No se anuncia: siempre lo acompaña un texto. Los mismos trazos que en el panel. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
