import { Fragment, useState } from 'react';
import WarehouseExport from './EquipmentWarehouseExport';
import { Download, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import type { UseEquipmentReturn } from '../../hooks/useEquipment';
import { warehouseRows, normalizeEquipmentSearch } from '../../types/equipment';
import Receipt from './EquipmentWarehouseOperations';
import './EquipmentWarehouse.css';

export default function EquipmentWarehouse({ h }: { h: UseEquipmentReturn }) {
  const [exportOpen, setExportOpen] = useState(false);
  const [query, search] = useState('');
  const [open, toggle] = useState('');
  const [form, show] = useState<string | null>(null);
  const rows = warehouseRows(h.stock);
  const otherUnits = h.stock.flatMap((item) =>
    item.status === 'active'
      ? item.variants
          .filter((v) => v.unit !== 'piece')
          .map((v) =>
            [
              item.name,
              v.size || 'Nieznany',
              v.availableQuantity,
              v.unit === 'pair' ? 'par.' : 'kpl.',
            ].join(' · '),
          )
      : [],
  );
  const visible = rows.filter((r) =>
    normalizeEquipmentSearch(r.name).includes(normalizeEquipmentSearch(query)),
  );
  function edit(name: string | null) {
    h.clearFormErrors();
    show(name);
  }
  if (h.stockError) return <p role="alert">{h.stockError}</p>;
  return (
    <>
      <section className="equipment-overview-card wh">
        <div className="wh-bar">
          <div>
            <h2>Stan magazynowy</h2>
            <span>
              Pozycje: {rows.length} · Dostępne sztuki:{' '}
              {rows.reduce((sum, r) => sum + r.total, 0)}
            </span>
          </div>
          <div className="wh-buttons">
            {h.canExportStock && (
              <button
                className="wh-export-button"
                disabled={h.busy || h.stockLoading}
                onClick={() => setExportOpen(true)}
              >
                <Download size={17} />
                Eksportuj
              </button>
            )}
            {h.canManageStock && form === null && (
              <button className="wh-primary" onClick={() => edit('')}>
                <Plus size={17} />
                Dodaj wyposażenie
              </button>
            )}
          </div>
        </div>
        {h.canManageStock && form !== null && (
          <Receipt initial={form} h={h} close={() => edit(null)} />
        )}
        <input
          type="search"
          aria-label="Szukaj wyposażenia"
          placeholder="Szukaj po nazwie…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {otherUnits.length > 0 && (
          <details>
            <summary>Pary i komplety poza sumą sztuk</summary>
            {otherUnits.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </details>
        )}
        <div className="wh-scroll">
          <table>
            <thead>
              <tr>
                <th>Lp.</th>
                <th>Nazwa wyposażenia</th>
                <th>Rozmiar</th>
                <th>Sztuki</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row, i) => {
                const expanded = open === row.id;
                const Icon = expanded ? ChevronDown : ChevronRight;
                return (
                  <Fragment key={row.id}>
                    <tr
                      className="wh-main"
                      onClick={() => toggle(expanded ? '' : row.id)}
                    >
                      <td>{i + 1}</td>
                      <th scope="row">
                        <button aria-expanded={expanded}>
                          <Icon size={17} />
                          {row.name}
                        </button>
                      </th>
                      <td>Wszystkie</td>
                      <td>{row.total}</td>
                    </tr>
                    {expanded &&
                      [...row.sizes]
                        .sort(([a], [b]) =>
                          a === 'Nieznany'
                            ? 1
                            : b === 'Nieznany'
                              ? -1
                              : a.localeCompare(b, 'pl', { numeric: true }),
                        )
                        .map(([size, n]) => (
                          <tr className="wh-detail" key={size}>
                            <td colSpan={2} />
                            <th scope="row">{size}</th>
                            <td>{n}</td>
                          </tr>
                        ))}
                    {expanded && h.canManageStock && form === null && (
                      <tr className="wh-detail">
                        <td colSpan={4}>
                          <button onClick={() => edit(row.name)}>
                            <Plus size={16} />
                            Dodaj rozmiar lub sztuki
                          </button>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <p>
            {rows.length ? 'Brak wyników wyszukiwania.' : 'Magazyn jest pusty.'}
          </p>
        )}
      </section>
      {exportOpen && h.canExportStock && (
        <WarehouseExport
          items={h.stock}
          query={query}
          close={() => setExportOpen(false)}
        />
      )}
    </>
  );
}
