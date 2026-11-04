import React from 'react';
import { Server, RefreshCw, X, ShieldCheck, Globe } from 'lucide-react';

export default function ServerStatusModal({ isOpen, onClose, serverUrl, status, latency, onCheckConnection }) {
  if (!isOpen) return null;

  const statusColor =
    status === 'online'  ? 'var(--accent)' :
    status === 'offline' ? 'var(--rose)'   : 'var(--amber)';

  const statusLabel =
    status === 'online'  ? 'CONECTAT (ONLINE)' :
    status === 'offline' ? 'DECONECTAT (OFFLINE)' : 'VERIFICARE...';

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-box">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 10, background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid rgba(52,215,162,.25)' }}>
              <Server style={{ width: 18 }} />
            </div>
            <div>
              <h2>Stare Conexiune Server</h2>
              <p style={{ fontSize: 11, color: '#7d9d94', marginTop: 3 }}>Monitorizare si Configurare Backend REST API</p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}><X /></button>
        </div>

        {/* Status grid */}
        <div style={{ padding: '16px', borderRadius: 12, background: 'rgba(0,0,0,.3)', border: '1px solid var(--border)', marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#7d9d94' }}>Stare Curenta:</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '5px 12px', borderRadius: 99, fontSize: 10, fontWeight: 700, color: statusColor, background: `${statusColor}18`, border: `1px solid ${statusColor}40` }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: statusColor, display: 'inline-block' }} />
              {statusLabel}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: 11, color: '#7d9d94' }}>Latenta Raspuns (Ping):</span>
            <span className="mono" style={{ color: 'var(--cyan)', fontSize: 12, fontWeight: 600 }}>
              {latency !== null ? `${latency} ms` : 'N/A'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: 11, color: '#7d9d94' }}>Endpoint Verificare:</span>
            <span className="mono" style={{ color: 'var(--cyan)', fontSize: 10, background: 'rgba(74,210,238,.08)', padding: '3px 8px', borderRadius: 5, border: '1px solid rgba(74,210,238,.2)' }}>
              {serverUrl}/api/health
            </span>
          </div>
        </div>

        {/* URL display */}
        <div style={{ marginBottom: 20 }}>
          <label className="field-label" style={{ marginBottom: 8 }}>URL Server Backend</label>
          <div style={{ position: 'relative' }}>
            <Globe style={{ width: 15, position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#6d9288' }} />
            <input
              className="field-input"
              type="text"
              value={serverUrl}
              readOnly
              style={{ paddingLeft: 36, opacity: 0.7 }}
            />
          </div>
          <p style={{ fontSize: 10, color: '#4d6960', marginTop: 6 }}>URL-ul serverului este configurat static. Contacteaza administratorul pentru modificari.</p>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className="btn-secondary"
            style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
            onClick={onCheckConnection}
            disabled={status === 'checking'}
          >
            <RefreshCw style={{ width: 13, ...(status === 'checking' ? { animation: 'spin 1s linear infinite' } : {}) }} />
            Testeaza Conexiunea
          </button>
          <button
            className="btn-primary"
            style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
            onClick={onClose}
          >
            <ShieldCheck style={{ width: 13 }} />
            Inchide
          </button>
        </div>
      </div>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
