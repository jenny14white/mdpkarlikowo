import { useEffect, useState } from 'react';
import { X, Pencil } from 'lucide-react';
import { USER_STATUS_LABELS, USER_ACCOUNT_TYPE_LABELS } from '../../types/user';
import type { Member, MemberDetailsData } from '../../types/member';
import {
  getMemberDetails,
  saveMemberExtra,
} from '../../services/membersService';
import { MemberForm } from './MemberForm';
import './MemberDetails.css';

type MemberDetailsProps = {
  member: Member;
  canSensitive: boolean;
  canEdit: boolean;
  onClose: () => void;
};

type DetailFieldProps = {
  label: string;
  value?: string | null;
};

function DetailField({ label, value }: DetailFieldProps) {
  return (
    <div className="member-detail-field">
      <dt>{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  );
}

const statusColors: Record<string, string> = {
  active: '#22c55e',
  inactive: '#9299a3',
  pending: '#eab308',
  blocked: '#ef4444',
  archived: '#64748b',
};

function formatDate(value?: string | null) {
  if (!value) return null;

  const parts = value.split('-');

  if (parts.length !== 3) return value;

  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function formatPhone(value?: string | null) {
  if (!value) return null;

  const digits = value.replace(/\D/g, '');

  if (digits.length === 11 && digits.startsWith('48')) {
    return `+48 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }

  if (digits.length === 9) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }

  return value;
}

export function MemberDetails({
  member,
  canSensitive,
  canEdit,
  onClose,
}: MemberDetailsProps) {
  const [data, setData] = useState<MemberDetailsData | null>(null);

  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    setData(null);
    setError('');
    setEditing(false);
    setLoading(canSensitive);

    if (canSensitive) {
      getMemberDetails(member.id)
        .then((result) => {
          if (active) setData(result);
        })
        .catch((cause) => {
          if (active) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Nie udało się pobrać danych członka.'
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [member.id, canSensitive]);

  const fullName = `${member.firstName} ${member.lastName}`.trim();

  const initials =
    `${member.firstName?.charAt(0) || ''}${
      member.lastName?.charAt(0) || ''
    }`.toUpperCase() || '?';

  const accountType = USER_ACCOUNT_TYPE_LABELS[member.accountType];

  const statusLabel = USER_STATUS_LABELS[member.status];

  const statusColor = statusColors[member.status] || '#9299a3';

  const joinedAt =
    member.createdAt?.toDate().toLocaleDateString('pl-PL') || null;

  const editable =
    canSensitive &&
    canEdit &&
    member.status !== 'archived' &&
    data !== null &&
    !loading;

  const privateValue = (value?: string | null) => {
    if (!canSensitive) return 'Brak uprawnień';
    if (loading) return 'Ładowanie...';
    if (error) return 'Nie udało się pobrać';
    return value || '—';
  };

  return (
    <aside className="member-details" aria-label="Szczegóły członka">
      <header className="member-details-header">
        <h2>Szczegóły członka</h2>

        <button
          type="button"
          className="member-details-close"
          aria-label="Zamknij szczegóły członka"
          title="Zamknij"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </header>

      <div className="member-details-body">
        <div className="member-details-profile">
          <div className="member-details-avatar">
            {member.photoURL ? (
              <img src={member.photoURL} alt={fullName} />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          <div className="member-details-identity">
            <h3>{fullName}</h3>

            <span className="member-details-type">{accountType}</span>

            <div className="member-details-status">
              <span
                className="member-details-status-dot"
                style={{ backgroundColor: statusColor }}
              />

              <span>{statusLabel}</span>
            </div>
          </div>
        </div>

        <section className="member-details-section">
          <h4>Podstawowe informacje</h4>

          <dl className="member-details-fields">
            <DetailField label="Imię i nazwisko" value={fullName} />

            <DetailField
              label="Data urodzenia"
              value={privateValue(formatDate(data?.birthDate))}
            />

            <DetailField
              label="Numer telefonu"
              value={
                canSensitive
                  ? formatPhone(member.phoneNumber)
                  : 'Brak uprawnień'
              }
            />

            {member.accountType === 'mdp' && (
              <DetailField
                label="Numer telefonu do opiekuna"
                value={privateValue(formatPhone(data?.guardianPhone))}
              />
            )}
          </dl>
        </section>

        <section className="member-details-section">
          <h4>Dodatkowe informacje</h4>

          <dl className="member-details-fields">
            <DetailField label="Adres e-mail" value={member.email} />

            <DetailField label="Typ użytkownika" value={accountType} />

            <DetailField label="Data dołączenia" value={joinedAt} />

            {(!editing || !editable) && (
              <>
                <DetailField
                  label="Adres zamieszkania"
                  value={privateValue(data?.address)}
                />

                <DetailField label="Uwagi" value={privateValue(data?.notes)} />
              </>
            )}
          </dl>

          {editing && editable && data && (
            <MemberForm
              value={data}
              onCancel={() => setEditing(false)}
              onSave={async (value) => {
                await saveMemberExtra(member.id, value);

                setData((previous) =>
                  previous
                    ? {
                        ...previous,
                        address: value.address.trim(),
                        notes: value.notes.trim(),
                      }
                    : previous
                );

                setEditing(false);
              }}
            />
          )}

          {error && canSensitive && (
            <div className="member-details-error" role="alert">
              {error}
            </div>
          )}
        </section>
      </div>

      {editable && !editing && (
        <footer className="member-details-footer">
          <button
            type="button"
            className="member-details-edit"
            onClick={() => setEditing(true)}
          >
            <Pencil size={14} />
            <span>Edytuj członka</span>
          </button>
        </footer>
      )}
    </aside>
  );
}

export default MemberDetails;
