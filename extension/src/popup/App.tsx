import logo from '../assets/logos/nylo-logo-auto.svg';
import es from '../i18n/es.json';

export function App() {
  return (
    <main className="shell">
      <header className="masthead">
        <h1 className="wordmark">
          <img className="logo" src={logo} alt={es['app.name']} width={1319} height={436} />
        </h1>
        <p className="tagline">{es['app.tagline']}</p>
      </header>
      <p className="baseline">{es['history.empty']}</p>
    </main>
  );
}
