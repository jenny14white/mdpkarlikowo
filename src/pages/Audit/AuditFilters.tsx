import { Search, X } from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import { DatePicker } from '../../components/DatePicker';
import type { UseAuditReturn } from '../../hooks/useAudit';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_MODULE_LABELS,
  isAuditAction,
  isAuditModule,
} from '../../types/audit';

function parseDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

export function AuditFilters({ h }: { h: UseAuditReturn }) {
  const f = h.filters;
  const active = Boolean(
    f.search ||
      f.module !== 'all' ||
      f.action !== 'all' ||
      f.dateFrom ||
      f.dateTo
  );
  return (
    <div className="audit-filters">
      <div className="audit-search form-group">
        <label className="form-label" htmlFor="audit-search">
          <Search size={15} /> Szukaj
        </label>
        <input
          id="audit-search"
          className="form-input"
          type="search"
          placeholder="Szukaj w dzienniku..."
          value={f.search}
          onChange={(e) => h.updateFilters({ search: e.target.value })}
        />
      </div>
      <Dropdown
        label="Moduł"
        value={f.module}
        options={[
          { value: 'all', label: 'Wszystkie moduły' },
          ...Object.entries(AUDIT_MODULE_LABELS).map(([value, label]) => ({
            value,
            label,
          })),
        ]}
        onChange={(value) => {
          if (value === 'all' || isAuditModule(value))
            h.updateFilters({ module: value });
        }}
      />
      <Dropdown
        label="Operacja"
        value={f.action}
        options={[
          { value: 'all', label: 'Wszystkie operacje' },
          ...Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({
            value,
            label,
          })),
        ]}
        onChange={(value) => {
          if (value === 'all' || isAuditAction(value))
            h.updateFilters({ action: value });
        }}
      />
      <DatePicker
        label="Data od"
        value={parseDate(f.dateFrom)}
        maxDate={parseDate(f.dateTo) ?? undefined}
        onClear={() => h.updateFilters({ dateFrom: '' })}
        onChange={(date) => {
          const dateFrom = formatDate(date);
          h.updateFilters({
            dateFrom,
            ...(f.dateTo && dateFrom > f.dateTo ? { dateTo: '' } : {}),
          });
        }}
      />
      <DatePicker
        label="Data do"
        value={parseDate(f.dateTo)}
        minDate={parseDate(f.dateFrom) ?? undefined}
        onClear={() => h.updateFilters({ dateTo: '' })}
        onChange={(date) => {
          const dateTo = formatDate(date);
          h.updateFilters({
            dateTo,
            ...(f.dateFrom && dateTo < f.dateFrom ? { dateFrom: '' } : {}),
          });
        }}
      />
      <button
        type="button"
        className="btn btn-secondary audit-reset"
        disabled={!active}
        onClick={h.resetFilters}
      >
        <X size={15} /> Wyczyść
      </button>
    </div>
  );
}

export default AuditFilters;
