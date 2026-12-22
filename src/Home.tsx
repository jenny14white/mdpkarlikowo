import { Link } from 'react-router-dom';
import {
  Users,
  CalendarDays,
  UserCheck,
  Box,
  Clock,
  ArrowRight,
  Flag,
  History,
  RefreshCw,
} from 'lucide-react';
import { useHome } from '../hooks/useHome';
import { Calendar } from '../components/Calendar';
import './Home.css';

export type Stats = {
  members: number;
  events: number;
  attendance: number;
  equipment: number;
};

const formatDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'short',
  });

export function Home({ name }: { name: string | null; status: string }) {
  const h = useHome();
  const eventPath = (id: string) =>
    h.access.events
      ? `/wydarzenia?eventId=${encodeURIComponent(id)}`
      : '/kalendarz';

  const cards = [
    {
      title: 'Członkowie',
      value: h.stats.members,
      desc: 'Aktywni członkowie',
      path: '/czlonkowie',
      Icon: Users,
      allowed: h.access.members,
      resource: h.members,
    },
    {
      title: 'Wydarzenia',
      value: h.stats.events,
      desc: 'Najbliższe 7 dni',
      path: h.access.events ? '/wydarzenia' : '/kalendarz',
      Icon: CalendarDays,
      allowed: h.access.events || h.access.calendar,
      resource: h.events,
    },
    {
      title: 'Obecności',
      value: h.stats.attendance,
      desc: 'Listy w tym tygodniu',
      path: '/obecnosci',
      Icon: UserCheck,
      allowed: h.access.attendance,
      resource: h.attendance,
    },
    {
      title: 'Wyposażenie',
      value: h.stats.equipment,
      desc: 'Aktywne pozycje ewidencji',
      path: '/wyposazenie',
      Icon: Box,
      allowed: h.access.equipment,
      resource: h.equipment,
    },
  ].filter((c) => c.allowed);

  if (!h.access.home) return null;

  return (
    <div className="home-dashboard">
      <header className="home-heading">
        <div>
          <span className="home-muted">Witaj{name ? ' ponownie,' : ''}</span>
          <h1>{name ? `${name}!` : 'MDP Karlikowo'}</h1>
          <p className="home-muted">
            Oto co dzieje się w Twojej drużynie dzisiaj.
          </p>
        </div>
        <div className="home-header-info">
          <div className="home-today-card">
            <Clock size={30} />
            <span className="home-today-date">
              <small>DZISIAJ</small>
              <strong>
                {h.now.toLocaleDateString('pl-PL', {
                  timeZone: 'Europe/Warsaw',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </strong>
              <small className="home-muted">
                {h.now.toLocaleDateString('pl-PL', {
                  timeZone: 'Europe/Warsaw',
                  weekday: 'long',
                })}
              </small>
            </span>
            <strong className="home-live-clock" aria-label="Czas w Warszawie">
              {h.time}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.refresh}
            aria-label="Odśwież panel"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </header>
      {h.access.statistics && cards.length > 0 && (
        <div className="home-stats">
          {cards.map(({ title, value, desc, path, Icon, resource }) => (
            <Link className="panel home-stat" to={path} key={title}>
              <div className="home-stat-top">
                <span className="home-icon">
                  <Icon size={27} />
                </span>
                <ArrowRight size={17} />
              </div>
              <strong>{title}</strong>
              <b>{resource.loading ? '…' : value ?? '—'}</b>
              <span className="home-muted">{resource.error || desc}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="home-widgets">
        {(h.access.events || h.access.calendar) && (
          <section className="panel home-widget">
            <h2>
              <Flag size={19} /> Nadchodzące wydarzenia
            </h2>
            {h.canViewUnit && (
              <div
                className="home-scope"
                role="group"
                aria-label="Zakres wydarzeń i kalendarza"
              >
                <button
                  type="button"
                  className={h.scope === 'personal' ? 'active' : ''}
                  aria-pressed={h.scope === 'personal'}
                  onClick={() => h.setScope('personal')}
                >
                  Osobiste
                </button>
                <button
                  type="button"
                  className={h.scope === 'unit' ? 'active' : ''}
                  aria-pressed={h.scope === 'unit'}
                  onClick={() => h.setScope('unit')}
                >
                  Jednostki
                </button>
              </div>
            )}
            {h.events.loading ? (
              <p className="home-muted">Wczytywanie…</p>
            ) : h.events.error ? (
              <p role="alert">{h.events.error}</p>
            ) : h.upcoming.length ? (
              <div className="home-list">
                {h.upcoming.slice(0, 5).map((e) => (
                  <Link key={e.id} to={eventPath(e.id)}>
                    <span className="home-date">{formatDate(e.startDate)}</span>
                    <div>
                      <strong>{e.name}</strong>
                      <small>
                        {e.allDay
                          ? 'Cały dzień'
                          : e.startTime || 'Godzina nieustalona'}
                        {e.location ? ` · ${e.location}` : ''}
                      </small>
                      {e.declarationsEnabled &&
                        e.declarationsCloseAt &&
                        e.declarationsCloseAt.toMillis() > h.now.getTime() && (
                          <small>
                            Deklaracje do{' '}
                            {e.declarationsCloseAt
                              .toDate()
                              .toLocaleString('pl-PL', {
                                timeZone: 'Europe/Warsaw',
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                          </small>
                        )}
                    </div>
                    <ArrowRight size={15} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="home-muted">Brak nadchodzących wydarzeń.</p>
            )}
            <Link
              className="home-link"
              to={h.access.events ? '/wydarzenia' : '/kalendarz'}
            >
              Zobacz wszystkie <ArrowRight size={15} />
            </Link>
          </section>
        )}
        {h.access.calendar && (
          <section className="panel home-widget">
            <h2>
              <CalendarDays size={19} /> Kalendarz
            </h2>
            <Calendar
              events={h.events.error ? [] : h.published}
              attendance={
                h.access.attendance && !h.attendance.error && !h.events.error
                  ? h.attendance.items.filter((list) =>
                      h.published.some((event) => event.id === list.eventId)
                    )
                  : []
              }
            />
            <div className="home-legend">
              <span>
                <i /> Wydarzenie
              </span>
              {h.access.attendance && (
                <span>
                  <i className="home-orange" /> Obecność
                </span>
              )}
            </div>
            <Link className="home-link" to="/kalendarz">
              Otwórz kalendarz <ArrowRight size={15} />
            </Link>
          </section>
        )}
        {h.access.activity && (
          <section className="panel home-widget" aria-busy={h.activityLoading}>
            <h2>
              <History size={19} /> Twoja ostatnia aktywność
            </h2>

            {h.activityLoading ? (
              <p className="home-muted" role="status">
                Wczytywanie aktywności…
              </p>
            ) : h.activityError ? (
              <div role="alert">
                <p className="home-muted">Nie udało się pobrać aktywności.</p>
                {h.access.audit && (
                  <details className="home-muted">
                    <summary>Szczegóły błędu</summary>
                    <p>{h.activityError}</p>
                  </details>
                )}
              </div>
            ) : h.activity.length ? (
              <div className="home-list">
                {h.activity.slice(0, 4).map((e) => {
                  const content = (
                    <>
                      <History size={17} />
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          display: 'grid',
                          gap: 4,
                        }}
                      >
                        <strong>{e.type}</strong>
                        <small>{e.name}</small>
                        <small>
                          {new Date(e.date).toLocaleString('pl-PL', {
                            timeZone: 'Europe/Warsaw',
                            dateStyle: 'short',
                            timeStyle: 'medium',
                          })}
                        </small>
                      </div>
                      {e.canOpen && <ArrowRight size={15} />}
                    </>
                  );

                  return e.canOpen ? (
                    <Link key={e.id} to={e.path}>
                      {content}
                    </Link>
                  ) : (
                    <div
                      key={e.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 0',
                        borderBottom: '1px solid var(--border)',
                        minWidth: 0,
                      }}
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="home-muted">Brak Twojej ostatniej aktywności.</p>
            )}

            {h.access.audit && (
              <Link className="home-link" to="/dziennik-zdarzen">
                Otwórz dziennik zdarzeń <ArrowRight size={15} />
              </Link>
            )}
          </section>
        )}
        <section className="panel home-widget home-quick-widget">
          <h2>Szybki dostęp</h2>
          <div className="home-quick">
            {cards.map(({ title, path, Icon }) => (
              <Link key={title} to={path}>
                <Icon size={25} />
                <strong>{title}</strong>
                <ArrowRight size={15} />
              </Link>
            ))}
          </div>
          {!cards.length && (
            <p className="home-muted">Brak dostępnych modułów.</p>
          )}
        </section>
      </div>
    </div>
  );
}
