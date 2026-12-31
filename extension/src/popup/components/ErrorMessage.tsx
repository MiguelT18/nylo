export function ErrorMessage({ id, text }: { id?: string; text: string }) {
  return (
    <p className="error" id={id} role="alert">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <circle cx="10" cy="10" r="8" />
        <path d="M10 5.8v5M10 13.9v.1" />
      </svg>
      {text}
    </p>
  );
}
