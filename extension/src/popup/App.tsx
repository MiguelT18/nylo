import es from '../i18n/es.json';

export function App() {
  return (
    <main className="shell">
      <header className="masthead">
        <h1 className="wordmark">{es['app.name']}</h1>
        <p className="tagline">{es['app.tagline']}</p>
      </header>
      <p className="baseline">{es['history.empty']}</p>
    </main>
  );
}
