const PATHS = {
  ok: 'M4 12l5 5L20 6',
  paused: 'M8 5v14M16 5v14',
  error: 'M12 3l10 18H2zM12 10v5M12 18v.1',
  pending: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  down: 'M12 5v14M6 13l6 6 6-6',
  up: 'M12 19V5M6 11l6-6 6 6',
  change: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  list: 'M4 6h16M4 12h16M4 18h16',
  next: 'M9 5l7 7-7 7',
  back: 'M19 12H5M11 6l-6 6 6 6',
  out: 'M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3',
  download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
} as const;

export type IconName = keyof typeof PATHS;

/** Siempre acompaña a un texto: por eso no se anuncia. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
