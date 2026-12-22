import { useEffect } from "react";
import { CheckCircle, Info, XCircle, X } from "lucide-react";
import "./Toast.css";
export function Toast({
  message,
  tone = "info",
  onClose,
}: {
  message: string;
  tone?: "success" | "info" | "danger";
  onClose: () => void;
}) {
  useEffect(() => {
    const id = setTimeout(onClose, 5000);
    return () => clearTimeout(id);
  }, [onClose]);
  const Icon = { success: CheckCircle, info: Info, danger: XCircle }[tone];
  return (
    <div role="status" className={"toast " + tone}>
      <Icon size={20} />
      <span>{message}</span>
      <button aria-label="Zamknij" onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  );
}
