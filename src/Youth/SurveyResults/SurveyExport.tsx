import { useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Download,
  ShieldCheck,
  Settings2,
  AlertCircle,
  Loader2,
  BarChart3,
  ListChecks,
  Users,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import type { UseSurveyResultsReturn } from '../../../hooks/useSurveyResults';
import type { SurveyExportOptions } from '../../../types/survey';

type ExportFormat = SurveyExportOptions['format'];

type ExportOptionKey =
  | 'includeStatistics'
  | 'includeCharts'
  | 'includeTextAnswers'
  | 'includeIndividualResponses';

export function SurveyExport({ h }: { h: UseSurveyResultsReturn }) {
  const survey = h.selectedSurvey;

  const [format, setFormat] = useState<ExportFormat>(
    h.canExportPdf ? 'pdf' : 'xlsx'
  );

  const [options, setOptions] = useState({
    includeStatistics: true,
    includeCharts: true,
    includeTextAnswers: false,
    includeIndividualResponses: false,
  });

  if (
    !h.canView ||
    !h.dataReady ||
    !survey ||
    !h.results ||
    (!h.canExportPdf && !h.canExportExcel)
  ) {
    return null;
  }

  const activeFormat: ExportFormat =
    format === 'pdf' && h.canExportPdf
      ? 'pdf'
      : format === 'xlsx' && h.canExportExcel
      ? 'xlsx'
      : h.canExportPdf
      ? 'pdf'
      : 'xlsx';

  const canIncludeIndividual = !h.anonymous && h.canViewIndividualResponses;

  const textAnswerCount = h.results.questions.reduce(
    (sum, question) => sum + question.textAnswers.length,
    0
  );

  const safeOptions: SurveyExportOptions = {
    format: activeFormat,
    includeStatistics: options.includeStatistics,
    includeCharts: options.includeCharts,
    includeTextAnswers: options.includeTextAnswers && textAnswerCount > 0,
    includeIndividualResponses:
      canIncludeIndividual && options.includeIndividualResponses,
  };

  function updateOption(key: ExportOptionKey, checked: boolean) {
    if (h.exporting) return;

    if (key === 'includeIndividualResponses' && !canIncludeIndividual) {
      return;
    }

    h.clearExportError();
    h.clearNotice();

    setOptions((previous) => ({
      ...previous,
      [key]: checked,
    }));
  }

  function changeFormat(value: ExportFormat) {
    if (h.exporting) return;

    if (
      (value === 'pdf' && !h.canExportPdf) ||
      (value === 'xlsx' && !h.canExportExcel)
    ) {
      return;
    }

    setFormat(value);
    h.clearExportError();
    h.clearNotice();
  }

  const exportItems = [
    {
      key: 'includeStatistics' as const,
      title: 'Statystyki ogólne',
      description:
        'Frekwencja, liczba odbiorców, uczestników i przesłanych formularzy.',
      Icon: BarChart3,
      allowed: true,
    },
    {
      key: 'includeCharts' as const,
      title:
        activeFormat === 'pdf'
          ? 'Wykresy odpowiedzi'
          : 'Graficzne paski procentowe',
      description:
        activeFormat === 'pdf'
          ? 'Wykresy słupkowe przedstawiające rozkład odpowiedzi.'
          : 'Paski danych w arkuszu Excel przedstawiające procenty odpowiedzi.',
      Icon: ListChecks,
      allowed: true,
    },
    {
      key: 'includeTextAnswers' as const,
      title: 'Odpowiedzi tekstowe',
      description:
        'Treść odpowiedzi otwartych. Mogą zawierać dane wpisane samodzielnie przez uczestników.',
      Icon: MessageSquare,
      allowed: textAnswerCount > 0,
    },
    {
      key: 'includeIndividualResponses' as const,
      title: 'Odpowiedzi indywidualne',
      description:
        'Imiona i nazwiska respondentów, daty przesłania oraz odpowiedzi na poszczególne pytania.',
      Icon: Users,
      allowed: canIncludeIndividual,
    },
  ];

  const formats = [
    {
      value: 'pdf' as const,
      title: 'Dokument PDF',
      extension: '.pdf',
      description:
        'Gotowy raport do wydrukowania lub przekazania uprawnionym osobom.',
      Icon: FileText,
      allowed: h.canExportPdf,
      tone: 'pdf',
    },
    {
      value: 'xlsx' as const,
      title: 'Arkusz Excel',
      extension: '.xlsx',
      description:
        'Dane w osobnych arkuszach, gotowe do filtrowania i dalszej analizy.',
      Icon: FileSpreadsheet,
      allowed: h.canExportExcel,
      tone: 'excel',
    },
  ];

  return (
    <div className="youth-results-content">
      <section className="panel youth-results-widget">
        <h2>
          <Download size={19} />
          Wybierz format raportu
        </h2>

        <div className="youth-results-export-grid">
          {formats
            .filter((item) => item.allowed)
            .map((item) => {
              const selected = activeFormat === item.value;

              return (
                <button
                  key={item.value}
                  type="button"
                  className={
                    'youth-results-export-card' +
                    (selected ? ' is-selected' : '')
                  }
                  aria-pressed={selected}
                  disabled={h.exporting}
                  onClick={() => changeFormat(item.value)}
                  style={{
                    textAlign: 'left',
                    color: 'inherit',
                    font: 'inherit',
                    cursor: h.exporting ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <span
                      className={'youth-results-export-icon is-' + item.tone}
                    >
                      <item.Icon size={29} />
                    </span>

                    {selected && (
                      <CheckCircle2 size={21} color="var(--red, #ff3028)" />
                    )}
                  </div>

                  <h3>{item.title}</h3>

                  <span className="youth-results-muted">
                    {item.description}
                  </span>

                  <span
                    className="youth-results-badge"
                    style={{ justifySelf: 'start' }}
                  >
                    {item.extension}
                  </span>
                </button>
              );
            })}
        </div>
      </section>

      <section className="panel youth-results-widget">
        <h2>
          <Settings2 size={19} />
          Zawartość raportu
        </h2>

        <p className="youth-results-muted">
          Raport zawsze zawiera podstawowe informacje o ankiecie oraz zbiorcze
          wyniki pytań. Wybierz dodatkowe elementy raportu.
        </p>

        {exportItems.map((item) => (
          <label
            key={item.key}
            className="youth-results-check"
            style={{
              opacity: item.allowed ? 1 : 0.5,
              cursor: item.allowed ? 'pointer' : 'not-allowed',
            }}
          >
            <input
              type="checkbox"
              checked={item.allowed && safeOptions[item.key]}
              disabled={h.exporting || !item.allowed}
              onChange={(event) => updateOption(item.key, event.target.checked)}
            />

            <span>
              <strong
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontWeight: 500,
                }}
              >
                <item.Icon size={16} />
                {item.title}
              </strong>

              <small>{item.description}</small>

              {!item.allowed && (
                <small>
                  {item.key === 'includeTextAnswers'
                    ? 'Brak odpowiedzi tekstowych.'
                    : 'Opcja niedostępna ze względu na prywatność lub uprawnienia.'}
                </small>
              )}
            </span>
          </label>
        ))}
      </section>

      {h.anonymous && (
        <div className="youth-results-privacy">
          <ShieldCheck size={23} />

          <div>
            <strong>Raport anonimowy</strong>

            <p>
              Eksport nie będzie zawierał listy respondentów, identyfikatorów
              kont ani przypisania odpowiedzi do użytkowników.
            </p>
          </div>
        </div>
      )}

      {safeOptions.includeIndividualResponses && (
        <div className="youth-results-warning">
          <AlertCircle size={21} />

          <div>
            <strong>Raport zawiera dane osobowe</strong>

            <p style={{ margin: '5px 0 0' }}>
              Przechowuj raport w bezpiecznym miejscu i udostępniaj go wyłącznie
              osobom posiadającym odpowiednie uprawnienia.
            </p>
          </div>
        </div>
      )}

      {safeOptions.includeTextAnswers && (
        <div className="youth-results-warning">
          <AlertCircle size={20} />

          <span>
            Odpowiedzi tekstowe mogą zawierać dane osobowe, nawet jeżeli ankieta
            została oznaczona jako anonimowa.
          </span>
        </div>
      )}

      <section className="panel youth-results-widget">
        <h2>
          <FileText size={19} />
          Podsumowanie eksportu
        </h2>

        <div className="youth-results-response-details">
          <div className="youth-results-response-answer">
            <small>Ankieta</small>
            <strong>{survey.title}</strong>
          </div>

          <div className="youth-results-response-answer">
            <small>Format pliku</small>

            <strong>
              {activeFormat === 'pdf'
                ? 'Dokument PDF (.pdf)'
                : 'Arkusz Excel (.xlsx)'}
            </strong>
          </div>

          <div className="youth-results-response-answer">
            <small>Tryb prywatności</small>

            <strong>{h.anonymous ? 'Anonimowy' : 'Imienny'}</strong>
          </div>

          <div className="youth-results-response-answer">
            <small>Liczba pytań</small>
            <strong>{survey.questions.length}</strong>
          </div>

          <div className="youth-results-response-answer">
            <small>Przesłane formularze</small>

            <strong>{h.results.statistics.responseCount}</strong>
          </div>

          <div className="youth-results-response-answer">
            <small>Odpowiedzi indywidualne</small>

            <strong>
              {safeOptions.includeIndividualResponses
                ? `Tak (${h.responses.length})`
                : 'Nie'}
            </strong>
          </div>
        </div>

        {h.exportError && (
          <div className="youth-results-error" role="alert">
            <AlertCircle size={20} />
            <span>{h.exportError}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary"
          disabled={h.exporting}
          onClick={() => void h.exportResults(safeOptions)}
          style={{
            minHeight: 46,
            width: '100%',
          }}
        >
          {h.exporting ? (
            <Loader2 size={20} className="youth-spin" />
          ) : (
            <Download size={20} />
          )}

          {h.exporting
            ? 'Generowanie raportu…'
            : activeFormat === 'pdf'
            ? 'Pobierz raport PDF'
            : 'Pobierz raport Excel'}
        </button>

        <p className="youth-results-muted" style={{ textAlign: 'center' }}>
          Raport zostanie wygenerowany na podstawie aktualnie wczytanych wyników
          ankiety.
        </p>
      </section>
    </div>
  );
}

export default SurveyExport;
