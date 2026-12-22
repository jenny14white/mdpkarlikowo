import { useMemo, useState } from 'react';

import {
  Download,
  FileText,
  FileSpreadsheet,
  Printer,
  X,
  Settings2,
  Check,
  AlertCircle,
  Loader2,
  Info,
  ClipboardList,
} from 'lucide-react';

import type { UseEquipmentReturn } from '../../hooks/useEquipment';

import {
  type EquipmentExportOptions,
  type EquipmentExportFormat,
  type EquipmentExportScope,
  type EquipmentAssignment,
  normalizeEquipmentSearch,
  EQUIPMENT_MEMBER_TYPE_LABELS,
  EQUIPMENT_MEMBER_STATUS_LABELS,
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_UNIT_SHORT_LABELS,
  DEFAULT_EQUIPMENT_EXPORT_OPTIONS,
  formatEquipmentDate,
  isActiveEquipmentAssignment,
} from '../../types/equipment';

import { Dropdown } from '../../components/Dropdown';
import './EquipmentExport.css';
import {
  type ExportCell,
  type ExportData,
  createFileName,
  createPdf,
  printDocument,
  exportExcel,
  exportCsv,
} from '../../services/equipmentExportService';

interface Props {
  h: UseEquipmentReturn;
}

interface ExportColumn {
  label: string;
  value: ExportCell;
  enabled?: boolean;
}

const FORMAT_OPTIONS = [
  {
    value: 'pdf',
    label: 'Dokument PDF',
    description: 'Gotowy dokument do zapisania',
    extension: '.pdf',
    icon: FileText,
    tone: 'red',
  },
  {
    value: 'print',
    label: 'Wydruk',
    description: 'Dokument do wydrukowania',
    extension: 'Drukarka',
    icon: Printer,
    tone: 'blue',
  },
  {
    value: 'xlsx',
    label: 'Arkusz Excel',
    description: 'Edytowalny arkusz kalkulacyjny',
    extension: '.xlsx',
    icon: FileSpreadsheet,
    tone: 'green',
  },
  {
    value: 'csv',
    label: 'Plik CSV',
    description: 'Uniwersalny format danych',
    extension: '.csv',
    icon: ClipboardList,
    tone: 'orange',
  },
] as const;

export function ExportFormats({
  value,
  onChange,
}: {
  value: EquipmentExportFormat;
  onChange: (format: EquipmentExportFormat) => void;
}) {
  return (
    <div className="equipment-export-formats">
      {FORMAT_OPTIONS.map((format) => {
        const Icon = format.icon;

        const selected = value === format.value;

        return (
          <button
            type="button"
            key={format.value}
            className={[
              'equipment-export-format',
              selected ? 'is-selected' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-pressed={selected}
            onClick={() => onChange(format.value)}
          >
            <span className={`equipment-export-format-icon is-${format.tone}`}>
              <Icon size={24} />
            </span>

            <span className="equipment-export-format-text">
              <strong>{format.label}</strong>

              <span>{format.description}</span>

              <small>{format.extension}</small>
            </span>

            <span className="equipment-export-format-check">
              {selected && <Check size={14} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const SCOPE_LABELS: Record<EquipmentExportScope, string> = {
  members: 'Zbiorcza ewidencja wyposażenia',
  member: 'Osobista karta wyposażenia',
};

function getExportTitle(
  h: UseEquipmentReturn,
  scope: EquipmentExportScope,
  memberId: string,
) {
  const member =
    scope === 'member'
      ? h.members.find((item) => item.id === memberId)
      : undefined;
  const name = member
    ? `${member.firstName} ${member.lastName}`.trim() || member.displayName
    : '';
  return name ? `${SCOPE_LABELS[scope]} – ${name}` : SCOPE_LABELS[scope];
}

const OPTION_FIELDS = [
  { key: 'includeSize', label: 'Rozmiar' },
  { key: 'includeCondition', label: 'Stan techniczny' },
  { key: 'includeQuantity', label: 'Ilość i jednostka' },
  { key: 'includeDate', label: 'Data wydania' },
  { key: 'includeNotes', label: 'Uwagi' },
  { key: 'includeSignature', label: 'Miejsca na podpisy' },
] as const;

function buildExportData(
  h: UseEquipmentReturn,
  options: EquipmentExportOptions,
): ExportData {
  const single = options.scope === 'member';
  const members = single
    ? h.members.filter((m) => m.id === options.memberId)
    : h.filteredMembers;
  const filters = h.memberFilters;
  const names = new Set(
    filters.itemNames.map(normalizeEquipmentSearch).filter(Boolean),
  );
  const columns = (
    member: UseEquipmentReturn['members'][number],
    assignment?: EquipmentAssignment,
  ): ExportColumn[] =>
    (
      [
        {
          label: 'Członek jednostki',
          value: member.displayName || `${member.firstName} ${member.lastName}`,
        },
        {
          label: 'Grupa',
          value: EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType],
        },
        {
          label: 'Status członka',
          value: EQUIPMENT_MEMBER_STATUS_LABELS[member.status],
        },
        {
          label: 'Wyposażenie',
          value:
            assignment?.itemName || 'Brak wyposażenia spełniającego kryteria',
        },
        {
          label: 'Rozmiar',
          value: assignment?.size || '—',
          enabled: options.includeSize,
        },
        {
          label: 'Ilość',
          value: assignment?.quantity ?? 0,
          enabled: options.includeQuantity,
        },
        {
          label: 'Jednostka',
          value: assignment
            ? EQUIPMENT_UNIT_SHORT_LABELS[assignment.unit]
            : '—',
          enabled: options.includeQuantity,
        },
        {
          label: 'Stan techniczny',
          value: assignment
            ? EQUIPMENT_CONDITION_LABELS[assignment.condition]
            : '—',
          enabled: options.includeCondition,
        },
        {
          label: 'Data wydania',
          value: assignment ? formatEquipmentDate(assignment.issueDate) : '—',
          enabled: options.includeDate,
        },
        {
          label: 'Uwagi',
          value: assignment?.notes || '',
          enabled: options.includeNotes,
        },
      ] as ExportColumn[]
    ).filter((column) => column.enabled !== false);
  const rows: ExportCell[][] = [];
  for (const member of members) {
    const assignments = h
      .getMemberAssignments(member.id)
      .filter(
        (a) =>
          isActiveEquipmentAssignment(a) &&
          (single ||
            ((filters.condition === 'all' ||
              a.condition === filters.condition) &&
              (names.size === 0 ||
                names.has(normalizeEquipmentSearch(a.itemName))))),
      );
    if (!assignments.length) rows.push(columns(member).map((c) => c.value));
    else
      for (const assignment of assignments)
        rows.push(columns(member, assignment).map((c) => c.value));
  }
  return {
    title: options.title,
    fileTitle: getExportTitle(h, options.scope, options.memberId),
    subtitle:
      single && members[0]
        ? members[0].displayName ||
          `${members[0].firstName} ${members[0].lastName}`
        : 'Ewidencja wyposażenia członków jednostki',
    headers: members[0] ? columns(members[0]).map((c) => c.label) : [],
    rows,
  };
}

export default function EquipmentExport({ h }: Props) {
  if (!h.exportOpen || !h.canExport) return null;
  return <EquipmentExportDialog h={h} />;
}

function EquipmentExportDialog({ h }: Props) {
  const [options, setOptions] = useState<EquipmentExportOptions>(() => {
    const initial = {
      ...DEFAULT_EQUIPMENT_EXPORT_OPTIONS,
      ...h.exportOptions,
    };

    return {
      ...initial,
      title: getExportTitle(
        h,
        initial.scope,
        initial.memberId || h.selectedMember?.id || '',
      ),
      memberId: initial.memberId || h.selectedMember?.id || '',
    };
  });

  const [exporting, setExporting] = useState(false);

  const [error, setError] = useState('');

  const [success, setSuccess] = useState('');

  const busy = h.busy || exporting;

  const scopeOptions: EquipmentExportScope[] = h.canReadMembers
    ? ['members', 'member']
    : [];

  const scopeAllowed = h.dataReady && scopeOptions.includes(options.scope);

  const data = useMemo(
    () =>
      scopeAllowed
        ? buildExportData(h, options)
        : {
            title: options.title,
            fileTitle: getExportTitle(h, options.scope, options.memberId),
            subtitle: '',
            headers: [],
            rows: [],
          },
    [h, options, scopeAllowed],
  );

  const updateOptions = (changes: Partial<EquipmentExportOptions>) => {
    setOptions((current) => ({
      ...current,
      ...changes,
    }));

    setError('');
    setSuccess('');
  };

  const changeScope = (scope: EquipmentExportScope) => {
    updateOptions({
      scope,
      title: getExportTitle(
        h,
        scope,
        options.memberId || h.selectedMember?.id || '',
      ),
      memberId:
        scope === 'member'
          ? options.memberId || h.selectedMember?.id || ''
          : options.memberId,
    });
  };

  const handleExport = async () => {
    if (busy || !h.canExport || !scopeAllowed) {
      return;
    }

    if (!options.title.trim()) {
      setError('Wprowadź tytuł dokumentu.');

      return;
    }

    if (options.scope === 'member' && !options.memberId) {
      setError('Wybierz członka jednostki.');

      return;
    }

    if (data.rows.length === 0) {
      setError('Brak danych do wyeksportowania.');

      return;
    }

    setExporting(true);
    setError('');
    setSuccess('');

    try {
      const exportData = {
        ...data,
        title: options.title.trim(),
      };

      switch (options.format) {
        case 'csv':
          exportCsv(exportData);
          break;

        case 'xlsx':
          await exportExcel(exportData, options);
          break;

        case 'pdf': {
          const doc = await createPdf(exportData, options);

          doc.save(createFileName(exportData.fileTitle, 'pdf'));

          break;
        }

        case 'print':
          await printDocument(exportData, options);

          break;
      }

      setSuccess(
        options.format === 'print'
          ? 'Otwarto dokument do wydruku.'
          : 'Przygotowano plik do pobrania.',
      );
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : 'Nie udało się przygotować eksportu.',
      );
    } finally {
      setExporting(false);
    }
  };

  if (!h.exportOpen || !h.canExport) {
    return null;
  }

  const visibleOptions = OPTION_FIELDS.filter(
    (option) => options.format !== 'csv' || option.key !== 'includeSignature',
  );

  return (
    <div
      className="equipment-export-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) {
          h.closeExport();
        }
      }}
    >
      <div
        className="equipment-export-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="equipment-export-title"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) {
            event.stopPropagation();
            h.closeExport();
          }
        }}
      >
        <header className="equipment-export-header">
          <div className="equipment-export-header-icon">
            <Download size={25} />
          </div>

          <div className="equipment-export-heading">
            <h2 id="equipment-export-title">Eksport wyposażenia</h2>

            <p>Przygotuj dokument lub arkusz z danymi wyposażenia.</p>
          </div>

          <button
            type="button"
            className="equipment-export-close"
            onClick={h.closeExport}
            disabled={busy}
            aria-label="Zamknij eksport"
            autoFocus
          >
            <X size={21} />
          </button>
        </header>

        <div className="equipment-export-content">
          <fieldset className="equipment-export-fieldset" disabled={busy}>
            <section className="equipment-export-section">
              <h3>
                <FileText size={18} />
                Format dokumentu
              </h3>

              <ExportFormats
                value={options.format}
                onChange={(format) => updateOptions({ format })}
              />
            </section>

            <section className="equipment-export-section">
              <h3>
                <ClipboardList size={18} />
                Zakres danych
              </h3>

              <Dropdown
                label="Rodzaj dokumentu"
                value={options.scope}
                options={scopeOptions.map((scope) => ({
                  value: scope,
                  label: SCOPE_LABELS[scope],
                }))}
                disabled={busy}
                onChange={(scope) => changeScope(scope as EquipmentExportScope)}
              />

              {options.scope === 'member' && (
                <Dropdown
                  label="Członek jednostki"
                  value={options.memberId}
                  options={[
                    { value: '', label: 'Wybierz członka' },
                    ...h.members.map((member) => ({
                      value: member.id,
                      label:
                        member.displayName ||
                        `${member.firstName} ${member.lastName}`,
                    })),
                  ]}
                  disabled={busy}
                  onChange={(memberId) =>
                    updateOptions({
                      memberId,
                      title: getExportTitle(h, 'member', memberId),
                    })
                  }
                />
              )}

              <label className="equipment-export-field">
                <span>Tytuł dokumentu</span>

                <input
                  type="text"
                  value={options.title}
                  maxLength={150}
                  onChange={(event) =>
                    updateOptions({
                      title: event.target.value,
                    })
                  }
                  placeholder="Wprowadź tytuł dokumentu"
                />
              </label>
            </section>

            <section className="equipment-export-section">
              <h3>
                <Settings2 size={18} />
                Zawartość dokumentu
              </h3>

              <div className="equipment-export-options">
                {visibleOptions.map((option) => (
                  <label key={option.key} className="equipment-export-option">
                    <input
                      type="checkbox"
                      checked={options[option.key]}
                      onChange={(event) =>
                        updateOptions({
                          [option.key]: event.target.checked,
                        })
                      }
                    />

                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </section>
          </fieldset>

          <div className="equipment-export-preview">
            <div className="equipment-export-preview-icon">
              <FileText size={22} />
            </div>

            <div>
              <strong>{options.title || 'Dokument wyposażenia'}</strong>

              <span>
                {data.rows.length} pozycji
                {' · '}
                {data.headers.length} kolumn
                {' · '}
                {options.format.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="equipment-export-information">
            <Info size={18} />

            <div>
              <strong>Informacje o eksporcie</strong>

              <p>
                {options.scope === 'member'
                  ? 'Dokument obejmuje aktywne wyposażenie wybranego członka niezależnie od filtrów listy.'
                  : 'Eksport uwzględnia aktualne filtry i wszystkie pasujące pozycje, niezależnie od paginacji.'}
              </p>

              {options.format === 'pdf' && (
                <p>
                  Dokument PDF wykorzystuje czcionkę Roboto obsługującą polskie
                  znaki.
                </p>
              )}

              {options.format === 'csv' && (
                <p>
                  Plik CSV zawiera dane tabelaryczne bez dodatkowego
                  formatowania i podpisów.
                </p>
              )}
            </div>
          </div>

          {!scopeAllowed && (
            <div className="equipment-export-message is-danger" role="alert">
              <AlertCircle size={18} />

              <span>Wybrany zakres eksportu jest niedostępny.</span>
            </div>
          )}

          {error && (
            <div className="equipment-export-message is-danger" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="equipment-export-message is-success" role="status">
              <Check size={18} />
              <span>{success}</span>
            </div>
          )}
        </div>

        <footer className="equipment-export-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.closeExport}
            disabled={busy}
          >
            Zamknij
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExport}
            disabled={
              busy ||
              !scopeAllowed ||
              data.rows.length === 0 ||
              !options.title.trim() ||
              (options.scope === 'member' && !options.memberId)
            }
          >
            {exporting ? (
              <Loader2 size={18} className="equipment-export-spin" />
            ) : options.format === 'print' ? (
              <Printer size={18} />
            ) : (
              <Download size={18} />
            )}

            {exporting
              ? 'Przygotowywanie...'
              : options.format === 'print'
                ? 'Drukuj dokument'
                : 'Pobierz dokument'}
          </button>
        </footer>
      </div>
    </div>
  );
}
