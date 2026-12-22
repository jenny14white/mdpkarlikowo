import { useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Eye,
  Pencil,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Users,
  Globe,
  UserCheck,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import { DatePicker } from '../../components/DatePicker';
import { parseCalendarDate } from '../../types/calendar';
import type { useEvents } from '../../hooks/useEvents';
import {
  EVENT_TYPES,
  EVENT_TABS,
  EVENT_TYPE_OPTIONS,
  EVENT_STATUS_OPTIONS,
  EVENT_STATUS_COLORS,
  EVENT_STATUS_LABELS,
  EVENT_ACCOUNT_TYPE_OPTIONS,
  EVENT_AUDIENCE_GROUP_LABELS,
  formatEventDateRange,
  formatEventTimeRange,
  getEventStatus,
  getEventAudience,
  getEventDate,
  isValidEventDate,
} from '../../types/event';
import { EVENT_ICONS } from './EventLegend';
import './EventList.css';

const MIN_EVENT_DATE = new Date(1900, 0, 1);
const MAX_EVENT_DATE = new Date(2099, 11, 31);

function readEventDate(value: string): Date | null {
  return isValidEventDate(value) ? parseCalendarDate(value) : null;
}

interface EventListProps {
  h: ReturnType<typeof useEvents>;
}

export function EventList({ h }: EventListProps) {
  const [advanced, setAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const total = h.filteredEvents.length;

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const currentPage = Math.min(page, pageCount);

  const visibleEvents = h.filteredEvents.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const activeFilters = Object.entries(h.filters).filter(
    ([, value]) => value !== '' && value !== 'all'
  ).length;

  useEffect(() => {
    setPage(1);
  }, [h.filters, h.tab, pageSize]);

  const invalidDateRange =
    Boolean(h.filters.dateFrom) &&
    Boolean(h.filters.dateTo) &&
    h.filters.dateFrom > h.filters.dateTo;

  const paginationDisabled = h.loading || Boolean(h.error) || invalidDateRange;

  return (
    <section className="event-list">
      <div className="event-list-tabs">
        {EVENT_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={['event-list-tab', h.tab === tab.value ? 'active' : '']
              .filter(Boolean)
              .join(' ')}
            aria-pressed={h.tab === tab.value}
            onClick={() => h.setTab(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="event-list-filters">
        <div className="event-list-search">
          <Search size={17} />

          <input
            className="form-input"
            placeholder="Szukaj wydarzenia..."
            aria-label="Szukaj wydarzenia"
            value={h.filters.search}
            onChange={(event) =>
              h.setFilters((previous) => ({
                ...previous,
                search: event.target.value,
              }))
            }
          />
        </div>

        <Dropdown
          label="Typ wydarzenia"
          value={h.filters.type}
          options={[
            {
              value: 'all',
              label: 'Wszystkie typy',
            },
            ...EVENT_TYPE_OPTIONS,
          ]}
          onChange={(type) =>
            h.setFilters((previous) => ({
              ...previous,
              type: type as typeof previous.type,
            }))
          }
        />

        <Dropdown
          label="Lokalizacja"
          value={h.filters.location}
          options={[
            {
              value: 'all',
              label: 'Wszystkie lokalizacje',
            },
            ...h.locations.map((location) => ({
              value: location,
              label: location,
            })),
          ]}
          onChange={(location) =>
            h.setFilters((previous) => ({
              ...previous,
              location,
            }))
          }
        />

        <Dropdown
          label="Status"
          value={h.filters.status}
          options={EVENT_STATUS_OPTIONS}
          onChange={(status) =>
            h.setFilters((previous) => ({
              ...previous,
              status: status as typeof previous.status,
            }))
          }
        />

        <button
          type="button"
          className={[
            'btn btn-secondary event-list-filter-button',
            advanced ? 'is-active' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-expanded={advanced}
          onClick={() => setAdvanced((previous) => !previous)}
        >
          <SlidersHorizontal size={16} />
          Filtry
          {activeFilters > 0 && (
            <span className="event-list-filter-count">{activeFilters}</span>
          )}
        </button>
      </div>

      {advanced && (
        <div className="event-list-advanced">
          <DatePicker
            label="Data od"
            value={readEventDate(h.filters.dateFrom)}
            minDate={MIN_EVENT_DATE}
            maxDate={readEventDate(h.filters.dateTo) ?? MAX_EVENT_DATE}
            inline
            onChange={(date) =>
              h.setFilters((previous) => ({
                ...previous,
                dateFrom: getEventDate(date),
              }))
            }
            onClear={() =>
              h.setFilters((previous) => ({
                ...previous,
                dateFrom: '',
              }))
            }
          />

          <DatePicker
            label="Data do"
            value={readEventDate(h.filters.dateTo)}
            minDate={readEventDate(h.filters.dateFrom) ?? MIN_EVENT_DATE}
            maxDate={MAX_EVENT_DATE}
            inline
            onChange={(date) =>
              h.setFilters((previous) => ({
                ...previous,
                dateTo: getEventDate(date),
              }))
            }
            onClear={() =>
              h.setFilters((previous) => ({
                ...previous,
                dateTo: '',
              }))
            }
          />

          <Dropdown
            label="Autor wydarzenia"
            value={h.filters.authorId}
            options={[
              {
                value: 'all',
                label: 'Wszyscy autorzy',
              },
              ...h.authors,
            ]}
            onChange={(authorId) =>
              h.setFilters((previous) => ({
                ...previous,
                authorId,
              }))
            }
          />

          <Dropdown
            label="Grupa odbiorców"
            value={h.filters.accountType}
            options={EVENT_ACCOUNT_TYPE_OPTIONS}
            onChange={(accountType) =>
              h.setFilters((previous) => ({
                ...previous,
                accountType: accountType as typeof previous.accountType,
              }))
            }
          />

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={h.resetFilters}
          >
            <RotateCcw size={15} />
            Wyczyść filtry
          </button>
        </div>
      )}

      {invalidDateRange && (
        <div className="event-list-warning">
          Data końcowa nie może być wcześniejsza od daty początkowej.
        </div>
      )}

      <div className="event-list-table-wrapper">
        <table className="event-list-table">
          <thead>
            <tr>
              <th>Data i godzina</th>
              <th>Nazwa wydarzenia</th>
              <th>Typ</th>
              <th>Lokalizacja</th>
              <th>Odbiorcy</th>
              <th>Status</th>
              <th>Akcje</th>
            </tr>
          </thead>

          <tbody>
            {h.loading ? (
              <tr>
                <td colSpan={7} className="event-list-empty">
                  Trwa pobieranie wydarzeń...
                </td>
              </tr>
            ) : invalidDateRange ? (
              <tr>
                <td colSpan={7} className="event-list-empty">
                  Popraw zakres dat.
                </td>
              </tr>
            ) : h.error ? (
              <tr>
                <td colSpan={7} className="event-list-empty">
                  Nie udało się pobrać wydarzeń.
                </td>
              </tr>
            ) : visibleEvents.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <div className="event-list-empty">
                    <CalendarDays size={35} />

                    <strong>Brak wydarzeń</strong>

                    <span>
                      Nie znaleziono wydarzeń spełniających wybrane kryteria.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              visibleEvents.map((event) => {
                const definition = EVENT_TYPES[event.type];
                const Icon = EVENT_ICONS[event.type];
                const status = getEventStatus(event, h.now);

                const audience = getEventAudience(event);

                const isWholeUnit = audience.wholeUnit;

                const hasGroups = audience.accountTypes.length > 0;

                const hasCustomRecipients = audience.userIds.length > 0;

                const selected = h.selectedEvent?.id === event.id;

                const groupLabels = audience.accountTypes.map(
                  (accountType) => EVENT_AUDIENCE_GROUP_LABELS[accountType]
                );

                const audienceLabels = isWholeUnit
                  ? ['Cała jednostka']
                  : [
                      ...groupLabels,
                      ...(hasCustomRecipients
                        ? [
                            `Spersonalizowani odbiorcy (${audience.userIds.length})`,
                          ]
                        : []),
                    ];

                const audienceDescription =
                  audienceLabels.length > 0
                    ? audienceLabels.join(', ')
                    : 'Brak odbiorców';

                const AudienceIcon = isWholeUnit
                  ? Globe
                  : hasGroups
                  ? Users
                  : UserCheck;

                return (
                  <tr
                    key={event.id}
                    className={[
                      selected ? 'is-selected' : '',
                      status === 'cancelled' ? 'is-cancelled' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => h.showDetails(event.id)}
                  >
                    <td>
                      <div className="event-list-date">
                        <strong>{formatEventDateRange(event)}</strong>

                        <span>{formatEventTimeRange(event)}</span>
                      </div>
                    </td>

                    <td>
                      <div className="event-list-name">
                        <div
                          className="event-list-type-icon"
                          style={{
                            color: definition.color,
                            background: `${definition.color}15`,
                          }}
                        >
                          <Icon size={17} />
                        </div>

                        <strong>{event.name}</strong>
                      </div>
                    </td>

                    <td>
                      <span
                        className="event-list-type"
                        style={{
                          color: definition.color,
                        }}
                      >
                        {definition.label}
                      </span>
                    </td>

                    <td>
                      <span className="event-list-location">
                        {event.location}
                      </span>
                    </td>

                    <td>
                      <div
                        className={[
                          'event-list-audience',
                          isWholeUnit
                            ? 'is-whole-unit'
                            : hasGroups
                            ? 'is-group'
                            : 'is-custom',
                        ].join(' ')}
                        title={audienceDescription}
                      >
                        {isWholeUnit ? (
                          <span className="event-list-audience-badge whole-unit">
                            <Globe size={14} />
                            Cała jednostka
                          </span>
                        ) : (
                          <>
                            {audience.accountTypes.includes('mdp') && (
                              <span className="event-list-audience-badge mdp">
                                <Users size={13} />
                                MDP
                              </span>
                            )}

                            {audience.accountTypes.includes('osp') && (
                              <span className="event-list-audience-badge osp">
                                <Users size={13} />
                                OSP
                              </span>
                            )}

                            {audience.accountTypes.includes(
                              'osp_management'
                            ) && (
                              <span className="event-list-audience-badge management">
                                <Users size={13} />
                                OSP Zarządzający
                              </span>
                            )}

                            {hasCustomRecipients && (
                              <span className="event-list-audience-badge custom">
                                <UserCheck size={13} />
                                Inne ({audience.userIds.length})
                              </span>
                            )}

                            {!hasGroups && !hasCustomRecipients && (
                              <span className="event-list-audience-badge empty">
                                <Users size={13} />
                                Brak odbiorców
                              </span>
                            )}
                          </>
                        )}

                        <span
                          className="event-list-audience-count"
                          title="Liczba uczestników zapisana w wydarzeniu"
                        >
                          <AudienceIcon size={13} />
                          {event.participantIds.length} zapisanych
                        </span>
                      </div>
                    </td>

                    <td>
                      <span
                        className="event-list-status"
                        style={{
                          color: EVENT_STATUS_COLORS[status],
                          background: `${EVENT_STATUS_COLORS[status]}12`,
                          borderColor: `${EVENT_STATUS_COLORS[status]}30`,
                        }}
                      >
                        <span
                          style={{
                            background: EVENT_STATUS_COLORS[status],
                          }}
                        />

                        {EVENT_STATUS_LABELS[status]}
                      </span>
                    </td>

                    <td>
                      <div className="event-list-actions">
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          title="Podgląd wydarzenia"
                          aria-label={`Podgląd: ${event.name}`}
                          onClick={(click) => {
                            click.stopPropagation();
                            h.showDetails(event.id);
                          }}
                        >
                          <Eye size={17} />
                        </button>

                        {h.canEditEvent(event) && (
                          <button
                            type="button"
                            className="btn btn-icon btn-ghost"
                            title="Edytuj wydarzenie"
                            aria-label={`Edytuj: ${event.name}`}
                            disabled={h.saving}
                            onClick={(click) => {
                              click.stopPropagation();
                              h.startEdit(event.id);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="event-list-pagination">
        <span>
          {h.loading
            ? 'Pobieranie wydarzeń...'
            : h.error
            ? 'Nie udało się pobrać wyników'
            : total === 0 || invalidDateRange
            ? 'Brak wyników'
            : `${(currentPage - 1) * pageSize + 1}–${Math.min(
                currentPage * pageSize,
                total
              )} z ${total} wydarzeń`}
        </span>

        <div className="event-list-pagination-controls">
          <Dropdown
            label="Na stronie"
            value={String(pageSize)}
            options={[
              {
                value: '10',
                label: '10',
              },
              {
                value: '25',
                label: '25',
              },
              {
                value: '50',
                label: '50',
              },
            ]}
            disabled={paginationDisabled}
            onChange={(value) => setPageSize(Number(value))}
          />

          <button
            type="button"
            className="btn btn-icon btn-secondary"
            title="Poprzednia strona"
            aria-label="Poprzednia strona"
            disabled={paginationDisabled || currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft size={17} />
          </button>

          <span>
            {currentPage} / {pageCount}
          </span>

          <button
            type="button"
            className="btn btn-icon btn-secondary"
            title="Następna strona"
            aria-label="Następna strona"
            disabled={paginationDisabled || currentPage >= pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}

export default EventList;
