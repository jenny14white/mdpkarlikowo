import { AlertCircle, Flag } from 'lucide-react';
import { Dialog } from '../../../components/Dialog';
import type { UseYouthForumReturn } from '../../../hooks/useYouthForum';

export function ForumReportModal({ h }: { h: UseYouthForumReturn }) {
  const target = h.selectedReply ?? h.selectedThread;

  if (!target || !h.capabilities.canReport) return null;

  return (
    <Dialog
      title={h.selectedReply ? 'Zgłoś wiadomość' : 'Zgłoś dyskusję'}
      tone="warning"
      size="md"
      onClose={h.backToThread}
      onConfirm={() => void h.submitReport()}
      confirmLabel={h.busy ? 'Wysyłanie…' : 'Wyślij zgłoszenie'}
      confirmDisabled={h.busy || h.reportReason.trim().length < 3}
      closeDisabled={h.busy}
    >
      <div className="youth-forum-form">
        <p className="youth-forum-muted">
          <Flag size={15} /> Zgłoszenie otrzymają wyłącznie uprawnieni
          moderatorzy.
        </p>

        <div className="youth-forum-post">
          <strong>{target.author.displayName}</strong>
          <div className="youth-forum-post-content">{target.content}</div>
        </div>

        <div className="youth-forum-field">
          <label htmlFor="forum-report-reason">Powód zgłoszenia</label>
          <textarea
            id="forum-report-reason"
            value={h.reportReason}
            rows={5}
            required
            minLength={3}
            maxLength={1000}
            disabled={h.busy}
            placeholder="Opisz, dlaczego zgłaszasz tę treść..."
            onChange={(event) => h.setReportReason(event.target.value)}
          />
          <small>{h.reportReason.length}/1000 znaków</small>
        </div>

        {h.formError && (
          <div className="youth-forum-error" role="alert">
            <AlertCircle size={18} />
            <span>{h.formError}</span>
          </div>
        )}
      </div>
    </Dialog>
  );
}

export default ForumReportModal;
