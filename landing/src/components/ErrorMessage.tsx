import styles from './WaitlistForm.module.css';

/** Error de un campo: se coloca justo debajo de él. */
export default function ErrorMessage({ id, text }: { id: string; text: string }) {
  return (
    <p className={styles['error']} id={id}>
      <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
        <path d="M10 2 19 18H1Z M10 8v4 M10 15v.5" />
      </svg>
      {text}
    </p>
  );
}
