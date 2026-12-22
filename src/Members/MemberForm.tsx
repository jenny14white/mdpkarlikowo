import { useState } from 'react';
import type { MemberExtra } from '../../types/member';
import './MemberForm.css';

export function MemberForm({
  value,
  onSave,
  onCancel,
}: {
  value: MemberExtra;
  onSave: (v: MemberExtra) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  return (
    <form
      className="member-form"
      onSubmit={async (e) => {
        e.preventDefault();

        if (busy) return;

        setBusy(true);
        setError('');

        try {
          await onSave(draft);
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Błąd zapisu.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Adres zamieszkania
        <textarea
          className="form-input"
          maxLength={500}
          disabled={busy}
          value={draft.address}
          onChange={(e) =>
            setDraft({
              ...draft,
              address: e.target.value,
            })
          }
        />
      </label>

      <label>
        Uwagi
        <textarea
          className="form-input"
          maxLength={2000}
          disabled={busy}
          value={draft.notes}
          onChange={(e) =>
            setDraft({
              ...draft,
              notes: e.target.value,
            })
          }
        />
      </label>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div className="member-form-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Anuluj
        </button>

        <button className="btn btn-primary" disabled={busy}>
          Zapisz
        </button>
      </div>
    </form>
  );
}

export default MemberForm;
