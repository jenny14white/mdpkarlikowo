import {
  type EquipmentStockItem,
  type EquipmentUnit,
  EQUIPMENT_UNIT_SHORT_LABELS,
  stockSize,
  normalizeEquipmentSearch,
} from '../types/equipment';
import type { ExportData, ExportCell } from './equipmentExportService';

export const stockFields = [
  ['number', 'Numer porządkowy'],
  ['size', 'Podział na rozmiary'],
  ['available', 'Dostępne w magazynie'],
  ['issued', 'Wydane członkom'],
  ['total', 'Stan ogółem'],
  ['zero', 'Pozycje z zerowym stanem dostępnym'],
  ['summary', 'Podsumowanie ilości'],
  ['includeSignature', 'Miejsce na podpisy'],
] as const;
export type StockFields = Record<(typeof stockFields)[number][0], boolean>;
export const initialFields: StockFields = {
  number: true,
  size: true,
  available: true,
  issued: true,
  total: true,
  zero: true,
  summary: true,
  includeSignature: false,
};
export function stockNames(items: EquipmentStockItem[]) {
  const names = new Map<string, string>();
  for (const item of items) {
    if (item.status !== 'active' || !item.variants.length) continue;
    const name = item.name.trim().replace(/\s+/g, ' ');
    names.set(name.toLocaleLowerCase('pl'), name);
  }
  return [...names].sort((a, b) => a[1].localeCompare(b[1], 'pl'));
}
export type StockScope = 'all' | 'visible' | 'selected';
export function buildWarehouseReport(
  items: EquipmentStockItem[],
  title: string,
  fields: StockFields,
  scope: StockScope,
  query: string,
  selected: Set<string>,
): ExportData {
  type Line = {
    name: string;
    size: string;
    unit: EquipmentUnit;
    available: number;
    issued: number;
    total: number;
  };
  const groups = new Map<string, Line>();
  for (const item of items) {
    if (item.status !== 'active') continue;
    const name = item.name.trim().replace(/\s+/g, ' ');
    const key = name.toLocaleLowerCase('pl');
    if (scope === 'selected' && !selected.has(key)) continue;
    if (
      scope === 'visible' &&
      !normalizeEquipmentSearch(name).includes(normalizeEquipmentSearch(query))
    )
      continue;
    for (const v of item.variants) {
      const size = fields.size ? stockSize(v.size) : '';
      const id = JSON.stringify([key, v.unit, size]);
      const line = groups.get(id) ?? {
        name,
        size,
        unit: v.unit,
        available: 0,
        issued: 0,
        total: 0,
      };
      line.available += v.availableQuantity;
      line.issued += v.totalQuantity - v.availableQuantity;
      line.total += v.totalQuantity;
      groups.set(id, line);
    }
  }
  const lines = [...groups.values()]
    .filter((r) => fields.zero || r.available > 0)
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'pl', { sensitivity: 'accent' }) ||
        a.unit.localeCompare(b.unit) ||
        Number(a.size === 'Nieznany') - Number(b.size === 'Nieznany') ||
        a.size.localeCompare(b.size, 'pl', { numeric: true }),
    );
  const columns: [string, (r: Line, i: number) => ExportCell][] = [];
  if (fields.number) columns.push(['Lp.', (_, i) => i + 1]);
  columns.push(['Nazwa wyposażenia', (r) => r.name]);
  if (fields.size) columns.push(['Rozmiar', (r) => r.size]);
  columns.push(['J.m.', (r) => EQUIPMENT_UNIT_SHORT_LABELS[r.unit]]);
  const amounts = [
    ['available', 'Dostępne'],
    ['issued', 'Wydane'],
    ['total', 'Ogółem'],
  ] as const;
  for (const [key, label] of amounts)
    if (fields[key]) columns.push([label, (r) => r[key]]);
  const sections = [
    scope === 'all'
      ? 'Cały magazyn'
      : scope === 'visible'
        ? 'Wyniki wyszukiwania'
        : 'Wybrane wyposażenie',
    fields.size ? 'Według rozmiarów' : 'Zestawienie zbiorcze',
  ];
  if (!fields.zero) sections.push('Tylko dostępne');
  const units = [...new Set(lines.map((r) => r.unit))];
  if (fields.summary)
    for (const unit of units) {
      const subset = lines.filter((r) => r.unit === unit);
      sections.push(
        amounts
          .filter(([key]) => fields[key])
          .map(
            ([key, label]) =>
              label +
              ': ' +
              subset.reduce((sum, r) => sum + r[key], 0) +
              ' ' +
              EQUIPMENT_UNIT_SHORT_LABELS[unit],
          )
          .join(' · '),
      );
    }
  return {
    warehouse: true,
    title: title.trim(),
    fileTitle: title.trim(),
    subtitle: sections.join('  |  '),
    headers: columns.map(([label]) => label),
    rows: lines.map((r, i) => columns.map(([, value]) => value(r, i))),
  };
}
