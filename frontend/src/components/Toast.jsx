import React, { useEffect } from 'react';
import { CheckCircle2, XCircle, AlertCircle, Info, X } from 'lucide-react';

const icons = {
  success: <CheckCircle2 style={{ width: 18, flexShrink: 0 }} />,
  error:   <XCircle style={{ width: 18, flexShrink: 0 }} />,
  warning: <AlertCircle style={{ width: 18, flexShrink: 0 }} />,
  info:    <Info style={{ width: 18, flexShrink: 0 }} />,
};

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(onClose, 4500);
    return () => clearTimeout(id);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className="toast-wrap">
      <div className={`toast ${toast.type || 'info'}`}>
        {icons[toast.type] || icons.info}
        <div style={{ flex: 1 }}>
          <div className="toast-title">{toast.title || toast.type}</div>
          <div className="toast-body">{toast.message}</div>
        </div>
        <button className="toast-close" onClick={onClose}><X style={{ width: 14 }} /></button>
        <div
          className="toast-progress"
          style={{
            background:
              toast.type === 'success' ? 'var(--accent)' :
              toast.type === 'error'   ? 'var(--rose)' :
              toast.type === 'warning' ? 'var(--amber)' : 'var(--cyan)',
          }}
        />
      </div>
    </div>
  );
}
