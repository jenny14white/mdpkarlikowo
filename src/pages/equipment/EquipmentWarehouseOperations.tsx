import { useState, type FormEvent } from 'react';
import type { UseEquipmentReturn } from '../../hooks/useEquipment';
import { stockSize, warehouseRows } from '../../types/equipment';
import './EquipmentWarehouseOperations.css';

export default function Receipt({
  h,
  initial,
  close,
}: {
  h: UseEquipmentReturn;
  initial: string;
  close: () => void;
}) {
  const [name, setName] = useState(initial);
  const [size, setSize] = useState('');
  const [unknown, setUnknown] = useState(false);
  const [quantity, setQuantity] = useState('1');
  const rows = warehouseRows(h.stock);
  const clean = name.trim().replace(/\s+/g, ' ');
  const existing = rows.find(
    (row) => row.name.toLowerCase() === clean.toLowerCase(),
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    const now = new Date();
    const operationDate = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 10);
    const variant = {
      size: stockSize(unknown ? '' : size),
      quantity: Number(quantity),
      condition: 'good' as const,
      unit: 'piece' as const,
    };
    const saved = existing
      ? await h.receiveStock({
          ...variant,
          stockItemId: existing.id,
          operationDate,
        })
      : await h.saveNewStockItem({
          name: clean,
          categoryId: '',
          variant,
          operationDate,
        });
    if (saved) close();
  }
  return (
    <form className="wh-form" onSubmit={submit}>
      <label>
        Nazwa wyposażenia
        <input
          required
          minLength={2}
          maxLength={120}
          autoFocus={!initial}
          list="wh-names"
          placeholder="np. Ubranie koszarowe"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <datalist id="wh-names">
        {rows.map((r) => (
          <option key={r.id} value={r.name} />
        ))}
      </datalist>
      <label>
        Rozmiar
        <input
          required={!unknown}
          disabled={unknown}
          autoFocus={!!initial}
          maxLength={40}
          list="wh-sizes"
          placeholder="np. M lub 176/100"
          value={unknown ? 'Nieznany' : size}
          onChange={(e) => setSize(e.target.value)}
        />
      </label>
      <datalist id="wh-sizes">
        {Array.from(existing?.sizes.keys() ?? []).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </datalist>
      <label>
        Liczba sztuk
        <input
          type="number"
          min="1"
          max="1000000"
          required
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
      </label>
      <label className="wh-check">
        <input
          type="checkbox"
          checked={unknown}
          onChange={(e) => setUnknown(e.target.checked)}
        />
        Rozmiar nieznany
      </label>
      <div>
        {existing
          ? 'Dodajesz do istniejącej pozycji. Stan po zapisie: ' +
            (existing.total + Number(quantity)) +
            ' szt.'
          : 'Nowa pozycja'}
      </div>
      <button type="button" disabled={!!h.operation} onClick={close}>
        Anuluj
      </button>
      <button
        className="wh-primary"
        disabled={
          !!h.operation || clean.length < 2 || (!unknown && !size.trim())
        }
      >
        {h.operation ? 'Zapisywanie…' : 'Przyjmij na stan'}
      </button>
    </form>
  );
}
