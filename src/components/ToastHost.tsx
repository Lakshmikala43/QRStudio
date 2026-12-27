import React, { useCallback, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  kind: ToastKind;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const idRef = useRef(1);

  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = idRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return { toasts, notify };
}

export const ToastHost: React.FC<{ toasts: ToastMessage[] }> = ({ toasts }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.kind === 'success' && <CheckCircle2 size={15} color="var(--mint-400)" />}
          {t.kind === 'error' && <AlertCircle size={15} color="var(--danger-500)" />}
          {t.kind === 'info' && <Info size={15} color="var(--violet-400)" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
};
