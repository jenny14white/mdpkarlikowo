import { useEffect, useId, useRef, type ReactNode } from 'react';
import {
  X,
  AlertTriangle,
  Check,
  Trash2,
  Pencil,
  Plus,
  Info,
} from 'lucide-react';
import './Dialog.css';

export type Tone =
  | 'danger'
  | 'warning'
  | 'success'
  | 'edit'
  | 'add'
  | 'info'
  | 'neutral';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

export type DialogProps = {
  title: string;
  children: ReactNode;
  tone?: Tone;
  size?: DialogSize;
  onClose: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  showIcon?: boolean;
  showFooter?: boolean;
  confirmDisabled?: boolean;
  closeDisabled?: boolean;
  className?: string;
};

const DIALOG_ICONS = {
  danger: Trash2,
  warning: AlertTriangle,
  success: Check,
  edit: Pencil,
  add: Plus,
  info: Info,
  neutral: null,
};

export function Dialog({
  title,
  children,
  tone = 'warning',
  size = 'sm',
  onClose,
  onConfirm,
  confirmLabel = 'OK',
  cancelLabel = 'Anuluj',
  showIcon = true,
  showFooter = true,
  confirmDisabled = false,
  closeDisabled = false,
  className = '',
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    if (!element.open) {
      element.showModal();
    }

    return () => {
      if (element.open) {
        element.close();
      }
    };
  }, []);

  const Icon = DIALOG_ICONS[tone];
  const hasIcon = showIcon && Icon !== null;

  const dialogClassName = [
    'dialog',
    tone,
    `dialog-size-${size}`,
    !hasIcon ? 'dialog-no-icon' : '',
    !showFooter ? 'dialog-no-footer' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const handleClose = () => {
    if (!closeDisabled) {
      onClose();
    }
  };

  const handleConfirm = () => {
    if (confirmDisabled) {
      return;
    }

    if (onConfirm) {
      onConfirm();
      return;
    }

    handleClose();
  };

  return (
    <dialog
      ref={ref}
      className={dialogClassName}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
    >
      <button
        type="button"
        className="dialog-close"
        aria-label="Zamknij"
        title="Zamknij"
        disabled={closeDisabled}
        onClick={handleClose}
      >
        <X size={18} />
      </button>

      <div className="dialog-body">
        {hasIcon && Icon && (
          <span className="dialog-icon" aria-hidden="true">
            <Icon size={27} />
          </span>
        )}

        <div className="dialog-main">
          <h3 id={titleId} className="dialog-title">
            {title}
          </h3>

          <div className="dialog-content">{children}</div>
        </div>
      </div>

      {showFooter && (
        <footer className="dialog-footer">
          {onConfirm && (
            <button
              type="button"
              className="dialog-cancel"
              disabled={closeDisabled}
              onClick={handleClose}
            >
              {cancelLabel}
            </button>
          )}

          <button
            type="button"
            className="dialog-confirm"
            disabled={confirmDisabled || (!onConfirm && closeDisabled)}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </button>
        </footer>
      )}
    </dialog>
  );
}

export default Dialog;
