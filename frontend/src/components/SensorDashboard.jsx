import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Activity, RefreshCw, Thermometer, Zap, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

const MONITORING_URL = `http://${window.location.hostname}:8084`;
const REFRESH_INTERVAL = 5000; // 5 secunde

const STATUS_CONFIG = {
  normal:   { color: '#34d7a2', dimColor: 'rgba(52,215,162,0.12)',  label: 'Normal',   icon: 'ok'       },
  warning:  { color: '#f0bd54', dimColor: 'rgba(240,189,84,0.12)', label: 'Atentie',  icon: 'warning'  },
  critical: { color: '#f06060', dimColor: 'rgba(240,96,96,0.12)',  label: 'Critic',   icon: 'critical' },
};

export default function SensorDashboard() {
  const [sensors, setSensors]       = useState([]);
  const [selected, setSelected]     = useState(null);
  const [history, setHistory]       = useState([]);
  const [loading, setLoading]       = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const histCanvasRef = useRef(null);

  /* ---- Fetch latest sensor states ---- */
  const fetchSensors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${MONITORING_URL}/sensors/latest`);
      if (res.ok) {
        const data = await res.json();
        setSensors(Array.isArray(data) ? data : []);
        setLastUpdate(new Date());
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  /* ---- Fetch history for selected device ---- */
  const fetchHistory = useCallback(async (deviceId) => {
    try {
      const res = await fetch(`${MONITORING_URL}/sensors/${deviceId}/history?limit=40`);
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data.reverse() : []);
      }
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchSensors();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchSensors();
      if (selected) fetchHistory(selected.device_id);
    }, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, [autoRefresh, selected, fetchSensors, fetchHistory]);

  const handleSelectSensor = (s) => {
    setSelected(s);
    fetchHistory(s.device_id);
  };

  /* ---- Draw history canvas ---- */
  useEffect(() => {
    const canvas = histCanvasRef.current;
    if (!canvas || history.length === 0) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const PAD = { top: 20, right: 16, bottom: 36, left: 44 };
    const cW = W - PAD.left - PAD.right;
    const cH = H - PAD.top - PAD.bottom;

    ctx.clearRect(0, 0, W, H);

    const temps  = history.map(h => h.temperature);
    const maxT   = Math.max(...temps, 100);
    const minT   = Math.min(...temps, 15);
    const rangeT = maxT - minT || 1;

    const yT = v => PAD.top + cH - ((v - minT) / rangeT) * cH;

    // Grid
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + (cH / 4) * i;
      ctx.strokeStyle = 'rgba(150,212,191,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(W - PAD.right, y); ctx.stroke();
      const val = maxT - (rangeT / 4) * i;
      ctx.fillStyle = 'rgba(150,212,191,0.4)';
      ctx.font = '9px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${val.toFixed(0)}°`, PAD.left - 4, y + 3);
    }

    // Status background stripes
    history.forEach((h, i) => {
      const x = PAD.left + i * (cW / (history.length - 1 || 1));
      const cfg = STATUS_CONFIG[h.status] || STATUS_CONFIG.normal;
      ctx.fillStyle = cfg.dimColor;
      ctx.fillRect(x - 4, PAD.top, 8, cH);
    });

    // Temperature line
    ctx.beginPath();
    history.forEach((h, i) => {
      const x = PAD.left + i * (cW / (history.length - 1 || 1));
      const y = yT(h.temperature);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#f0bd54';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Dots cu culoarea statusului
    history.forEach((h, i) => {
      const x = PAD.left + i * (cW / (history.length - 1 || 1));
      const y = yT(h.temperature);
      const cfg = STATUS_CONFIG[h.status] || STATUS_CONFIG.normal;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = cfg.color;
      ctx.fill();
    });

    // X labels (timestamps)
    const step = Math.max(1, Math.floor(history.length / 6));
    history.forEach((h, i) => {
      if (i % step !== 0 && i !== history.length - 1) return;
      const x = PAD.left + i * (cW / (history.length - 1 || 1));
      const d = new Date(h.timestamp);
      const label = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
      ctx.fillStyle = 'rgba(150,212,191,0.4)';
      ctx.font = '9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, H - PAD.bottom + 12);
    });

    // Y axis label
    ctx.save();
    ctx.translate(10, PAD.top + cH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(240,189,84,0.5)';
    ctx.font = '9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Temperatura (°C)', 0, 0);
    ctx.restore();

  }, [history]);

  const statusCount = { normal: 0, warning: 0, critical: 0 };
  sensors.forEach(s => { if (statusCount[s.status] !== undefined) statusCount[s.status]++; });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header stats */}
      <div className="metrics-grid">
        <SensorMetric label="Senzori normali"  value={statusCount.normal}   color="#34d7a2" icon="ok" />
        <SensorMetric label="Atentie"          value={statusCount.warning}  color="#f0bd54" icon="warning" />
        <SensorMetric label="Stare critica"    value={statusCount.critical} color="#f06060" icon="critical" />
        <article className="metric-card">
          <div className="metric-icon cyan"><Activity /></div>
          <span className="metric-label">Ultima actualizare</span>
          <div className="metric-value" style={{ fontSize: 13 }}>
            {lastUpdate ? lastUpdate.toLocaleTimeString('ro-RO') : '—'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <button
              onClick={() => setAutoRefresh(a => !a)}
              style={{
                fontSize: 10, padding: '3px 8px', borderRadius: 6, border: '1px solid var(--border)',
                background: autoRefresh ? 'var(--accent-dim)' : 'transparent',
                color: autoRefresh ? 'var(--accent)' : 'var(--fg)',
                cursor: 'pointer',
              }}
            >
              {autoRefresh ? 'Auto ON' : 'Auto OFF'}
            </button>
            <button onClick={fetchSensors} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', padding: 0 }}>
              <RefreshCw style={{ width: 13, ...(loading ? { animation: 'spin 1s linear infinite' } : {}) }} />
            </button>
          </div>
        </article>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: sensors.length > 0 && selected ? '1fr 340px' : '1fr', gap: 16 }}>

        {/* Sensor cards grid */}
        <section className="panel" style={{ padding: 0 }}>
          <div className="table-toolbar">
            <div className="toolbar-title"><Activity /><strong>Stare Senzori in Timp Real</strong></div>
            <span style={{ fontSize: 11, color: 'rgba(150,212,191,0.5)' }}>Refresh la fiecare 5s</span>
          </div>
          <div style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
            {sensors.length === 0 ? (
              <div style={{ gridColumn: '1/-1', padding: 32, textAlign: 'center', color: '#4d6960', fontSize: 12 }}>
                Nu exista date de la senzori. Porneste simulatorul pentru a genera date.
              </div>
            ) : sensors.map(s => (
              <SensorCard
                key={s.device_id}
                sensor={s}
                isSelected={selected?.device_id === s.device_id}
                onClick={() => handleSelectSensor(s)}
              />
            ))}
          </div>
        </section>

        {/* History panel */}
        {selected && (
          <section className="panel" style={{ padding: 0 }}>
            <div className="table-toolbar" style={{ padding: '12px 16px' }}>
              <div>
                <p className="eyebrow" style={{ marginBottom: 2 }}>ISTORIC SENZOR</p>
                <strong style={{ fontSize: 12 }}>{selected.device_name || `Device #${selected.device_id}`}</strong>
              </div>
              <button className="icon-btn" onClick={() => setSelected(null)} style={{ fontSize: 18 }}>×</button>
            </div>

            {/* Current values */}
            <div style={{ padding: '0 14px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <ValueBadge label="Temperatura" value={`${selected.temperature?.toFixed(1)}°C`} color="#f0bd54" />
              <ValueBadge label="Tensiune"    value={`${selected.voltage?.toFixed(1)}V`}      color="#4ad2ee" />
              <ValueBadge label="Curent"      value={`${selected.current_a?.toFixed(1)}A`}    color="#34d7a2" />
            </div>

            {/* History chart */}
            <div style={{ padding: '0 14px 14px' }}>
              <p className="eyebrow" style={{ marginBottom: 8 }}>EVOLUTIE TEMPERATURA</p>
              <div style={{ background: 'rgba(4,14,12,.5)', borderRadius: 10, border: '1px solid var(--border)', padding: '8px 4px 4px' }}>
                {history.length > 1 ? (
                  <canvas ref={histCanvasRef} width={280} height={180}
                    style={{ width: '100%', height: 180, display: 'block' }} />
                ) : (
                  <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#4d6960' }}>
                    Se acumuleaza date...
                  </div>
                )}
              </div>
              {/* Status history list */}
              <p className="eyebrow" style={{ marginTop: 14, marginBottom: 8 }}>ULTIMELE EVENIMENTE</p>
              <div style={{ maxHeight: 160, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {history.slice().reverse().slice(0, 10).map(h => {
                  const cfg = STATUS_CONFIG[h.status] || STATUS_CONFIG.normal;
                  const t   = new Date(h.timestamp);
                  return (
                    <div key={h.id} style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px',
                      borderRadius: 6, background: cfg.dimColor, fontSize: 10,
                    }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: cfg.color, flexShrink: 0 }} />
                      <span style={{ color: cfg.color, fontWeight: 700, minWidth: 50 }}>{cfg.label}</span>
                      <span style={{ color: 'rgba(150,212,191,0.6)', flex: 1 }}>
                        {h.temperature?.toFixed(1)}°C · {h.voltage?.toFixed(0)}V
                      </span>
                      <span style={{ color: 'rgba(150,212,191,0.4)' }}>
                        {t.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function SensorCard({ sensor, isSelected, onClick }) {
  const cfg = STATUS_CONFIG[sensor.status] || STATUS_CONFIG.normal;
  const tempPct  = Math.min(100, (sensor.temperature / 100) * 100);
  const voltPct  = Math.min(100, Math.max(0, ((sensor.voltage - 195) / 55) * 100));
  const currentPct = Math.min(100, (sensor.current_a / 20) * 100);

  return (
    <div
      onClick={onClick}
      style={{
        borderRadius: 12, padding: 14, cursor: 'pointer',
        border: `1px solid ${isSelected ? cfg.color : 'var(--border)'}`,
        background: isSelected ? cfg.dimColor : 'rgba(255,255,255,0.03)',
        transition: 'all 0.2s ease',
        boxShadow: isSelected ? `0 0 12px ${cfg.color}30` : 'none',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--fg)', marginBottom: 2 }}>
            {sensor.device_name || `Device #${sensor.device_id}`}
          </div>
          <div style={{ fontSize: 9, color: 'rgba(150,212,191,0.4)' }}>ID #{sensor.device_id}</div>
        </div>
        <div style={{
          padding: '3px 8px', borderRadius: 20, fontSize: 9, fontWeight: 700,
          background: cfg.dimColor, color: cfg.color, border: `1px solid ${cfg.color}40`,
        }}>
          {cfg.label.toUpperCase()}
        </div>
      </div>

      {/* Bars */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <MiniBar label="Temp" value={`${sensor.temperature?.toFixed(1)}°C`} pct={tempPct}  color="#f0bd54" />
        <MiniBar label="Volt" value={`${sensor.voltage?.toFixed(0)}V`}      pct={voltPct}  color="#4ad2ee" />
        <MiniBar label="Cur"  value={`${sensor.current_a?.toFixed(1)}A`}    pct={currentPct} color="#34d7a2" />
      </div>
    </div>
  );
}

function MiniBar({ label, value, pct, color }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span style={{ fontSize: 9, color: 'rgba(150,212,191,0.5)' }}>{label}</span>
        <span style={{ fontSize: 9, fontWeight: 600, color }}>{value}</span>
      </div>
      <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 4, transition: 'width 0.5s ease' }} />
      </div>
    </div>
  );
}

function ValueBadge({ label, value, color }) {
  return (
    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', textAlign: 'center' }}>
      <div style={{ fontSize: 9, color: 'rgba(150,212,191,0.4)', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 700, color }}>{value}</div>
    </div>
  );
}

function SensorMetric({ label, value, color, icon }) {
  const icons = {
    ok:       <CheckCircle  style={{ width: 16 }} />,
    warning:  <AlertTriangle style={{ width: 16 }} />,
    critical: <XCircle      style={{ width: 16 }} />,
  };
  return (
    <article className="metric-card">
      <div className="metric-icon" style={{ color, background: `${color}18` }}>{icons[icon]}</div>
      <span className="metric-label">{label}</span>
      <div className="metric-value" style={{ color }}>{value}<small>senzori</small></div>
    </article>
  );
}
