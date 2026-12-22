import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  FolderOpen,
  ShieldAlert,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useYouth, YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import Files from '../../Files/Files';
import '../Youth.css';

export function YouthFiles() {
  const youth = useYouth();

  return (
    <div className="youth-page youth-files-page">
      <header className="youth-heading">
        <div>
          <Link to={YOUTH_BASE_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} />
            Dla druhów MDP
          </Link>

          <h1>Pliki MDP</h1>

          <p>
            Dokumenty, materiały szkoleniowe, regulaminy i pliki udostępnione
            druhom MDP Karlikowo.
          </p>
        </div>
      </header>

      {!youth.ready ? (
        <section className="panel youth-state" role="status" aria-live="polite">
          <span className="youth-state-icon">
            <Loader2 size={32} className="youth-spin" />
          </span>

          <h2>Sprawdzanie uprawnień</h2>

          <p>Trwa przygotowywanie przestrzeni plików.</p>
        </section>
      ) : youth.error ? (
        <section className="panel youth-state">
          <span className="youth-state-icon">
            <AlertCircle size={32} />
          </span>

          <h2>Nie udało się sprawdzić dostępu</h2>

          <p>Odśwież aplikację lub skontaktuj się z administratorem systemu.</p>
        </section>
      ) : !youth.canView || !youth.access.files ? (
        <section className="panel youth-state">
          <span className="youth-state-icon">
            <ShieldAlert size={32} />
          </span>

          <h2>Brak dostępu do plików MDP</h2>

          <p>
            Nie masz wymaganych uprawnień do korzystania z przestrzeni plików.
          </p>

          <Link to={YOUTH_BASE_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} />
            Wróć do strefy MDP
          </Link>
        </section>
      ) : (
        <>
          <section className="panel youth-welcome">
            <span className="youth-welcome-icon">
              <FolderOpen size={32} strokeWidth={1.6} />
            </span>

            <div className="youth-welcome-content">
              <span className="youth-eyebrow">ZASOBY MDP KARLIKOWO</span>

              <h2>Przestrzeń plików drużyny</h2>

              <p>
                Korzystaj z dokumentów i materiałów dostępnych dla Twojego
                konta. Możliwość dodawania, pobierania, edytowania i usuwania
                plików zależy od nadanych uprawnień.
              </p>
            </div>
          </section>

          <Files key={youth.userId} mode="youth" />
        </>
      )}
    </div>
  );
}

export default YouthFiles;
