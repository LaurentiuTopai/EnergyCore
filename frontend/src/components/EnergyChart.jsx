import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BarChart3, TrendingUp, Calendar, RefreshCw, Zap } from 'lucide-react';

const MONITORING_URL = `http://${window.location.hostname}:8084`;

export default function EnergyChart({ user, serverUrl, showToast }) {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [chartType, setChartType]       = useState('bar'); // 'bar' | 'line'
  const [readings, setReadings]         = useState(Array.from({ length: 24 }, (_, i) => ({ hour: i, energy_kwh: 0 })));
  const [devices, setDevices]           = useState([]);
  const [loading, setLoading]           = useState(false);
  const [totalKwh, setTotalKwh]         = useState(0);
  const [peakHour, setPeakHour]         = useState(null);
  const canvasRef = useRef(null);

  /* ---- Fetch devices pentru user curent ---- */
  const fetchDevices = useCallback(async () => {
    if (!user?.token) return [];
    try {
      const res = await fetch(`${serverUrl}/api/devices`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setDevices(list);
        return list;
      }
    } catch { /* silent */ }
    return [];
  }, [user?.token, serverUrl]);

  /* ---- Fetch readings pentru ziua selectata ---- */
  const fetchReadings = useCallback(async (devList) => {
    setLoading(true);
    try {
      const ids = (devList || devices).map(d => d.id).join(',');
      const url = `${MONITORING_URL}/readings/hourly?date=${selectedDate}${ids ? `&device_ids=${ids}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Eroare la incarcarea datelor');
      const data = await res.json();
      const filled = Array.isArray(data) && data.length === 24
        ? data
        : Array.from({ length: 24 }, (_, i) => ({ hour: i, energy_kwh: 0 }));
      setReadings(filled);
      const total = filled.reduce((s, r) => s + r.energy_kwh, 0);
      setTotalKwh(total);
      const peak = filled.reduce((m, r) => r.energy_kwh > m.energy_kwh ? r : m, filled[0]);
      setPeakHour(peak?.energy_kwh > 0 ? peak : null);
    } catch (err) {
      showToast?.('error', 'Eroare Monitoring', err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, devices, showToast]);

  useEffect(() => {
    fetchDevices().then(devList => fetchReadings(devList));
  }, [selectedDate]);

  useEffect(() => {
    if (devices.length > 0) fetchReadings(devices);
  }, []);

  /* ---- Canvas drawing ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const PAD = { top: 24, right: 20, bottom: 44, left: 52 };
    const chartW = W - PAD.left - PAD.right;
    const chartH = H - PAD.top - PAD.bottom;

    ctx.clearRect(0, 0, W, H);

    const maxVal = Math.max(...readings.map(r => r.energy_kwh), 0.1);
    const yScale = v => PAD.top + chartH - (v / maxVal) * chartH;

    // Grid lines
    const gridLines = 5;
    ctx.strokeStyle = 'rgba(150, 212, 191, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= gridLines; i++) {
      const y = PAD.top + (chartH / gridLines) * i;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(W - PAD.right, y);
      ctx.stroke();

      // Y labels
      const val = maxVal - (maxVal / gridLines) * i;
      ctx.fillStyle = 'rgba(150, 212, 191, 0.5)';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(val.toFixed(2), PAD.left - 6, y + 4);
    }

    if (chartType === 'bar') {
      const barW = (chartW / 24) * 0.65;
      const gap  = (chartW / 24) * 0.35;

      readings.forEach((r, i) => {
        const x = PAD.left + i * (chartW / 24) + gap / 2;
        const barH = (r.energy_kwh / maxVal) * chartH;
        const y = yScale(r.energy_kwh);

        // Bar gradient
        const isPeak = peakHour && r.hour === peakHour.hour;
        const grad = ctx.createLinearGradient(0, y, 0, PAD.top + chartH);
        if (isPeak) {
          grad.addColorStop(0, 'rgba(240,189,84,0.9)');
          grad.addColorStop(1, 'rgba(240,189,84,0.15)');
        } else {
          grad.addColorStop(0, 'rgba(52, 215, 162, 0.85)');
          grad.addColorStop(1, 'rgba(52, 215, 162, 0.08)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [3, 3, 0, 0]);
        ctx.fill();

        // X labels (every 4 hours)
        if (i % 4 === 0 || i === 23) {
          ctx.fillStyle = 'rgba(150, 212, 191, 0.5)';
          ctx.font = '10px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${String(i).padStart(2, '0')}:00`, x + barW / 2, H - PAD.bottom + 14);
        }
      });

    } else {
      // Line chart
      ctx.beginPath();
      readings.forEach((r, i) => {
        const x = PAD.left + i * (chartW / 23);
        const y = yScale(r.energy_kwh);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      // Fill area
      const lastX = PAD.left + 23 * (chartW / 23);
      ctx.lineTo(lastX, PAD.top + chartH);
      ctx.lineTo(PAD.left, PAD.top + chartH);
      ctx.closePath();
      const areaGrad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + chartH);
      areaGrad.addColorStop(0, 'rgba(52, 215, 162, 0.22)');
      areaGrad.addColorStop(1, 'rgba(52, 215, 162, 0.01)');
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Line stroke
      ctx.beginPath();
      readings.forEach((r, i) => {
        const x = PAD.left + i * (chartW / 23);
        const y = yScale(r.energy_kwh);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(52, 215, 162, 0.9)';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Dots
      readings.forEach((r, i) => {
        const x = PAD.left + i * (chartW / 23);
        const y = yScale(r.energy_kwh);
        const isP = peakHour && r.hour === peakHour.hour;
        ctx.beginPath();
        ctx.arc(x, y, isP ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = isP ? '#f0bd54' : '#34d7a2';
        ctx.fill();
      });

      // X labels every 4h
      readings.forEach((r, i) => {
        if (i % 4 === 0 || i === 23) {
          const x = PAD.left + i * (chartW / 23);
          ctx.fillStyle = 'rgba(150, 212, 191, 0.5)';
          ctx.font = '10px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${String(i).padStart(2, '0')}:00`, x, H - PAD.bottom + 14);
        }
      });
    }

    // Y axis label
    ctx.save();
    ctx.translate(14, PAD.top + chartH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(150, 212, 191, 0.4)';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('kWh', 0, 0);
    ctx.restore();

  }, [readings, chartType, peakHour]);

  const handleRefresh = async () => {
    const devList = await fetchDevices();
    fetchReadings(devList);
  };

  return (
    <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr' }}>

      {/* Header stats */}
      <div className="grid-full metrics-grid">
        <article className="metric-card">
          <div className="metric-icon"><Zap /></div>
          <span className="metric-label">Consum total zi selectata</span>
          <div className="metric-value">{totalKwh.toFixed(3)}<small>kWh</small></div>
          <div className="metric-detail"><b>{selectedDate}</b></div>
        </article>
        <article className="metric-card">
          <div className="metric-icon amber"><TrendingUp /></div>
          <span className="metric-label">Ora de varf</span>
          <div className="metric-value" style={{ fontSize: 22 }}>
            {peakHour ? `${String(peakHour.hour).padStart(2, '0')}:00` : '—'}
            <small>{peakHour ? `${peakHour.energy_kwh.toFixed(3)} kWh` : 'fara date'}</small>
          </div>
          <div className="metric-detail"><b>consum maxim orar</b></div>
        </article>
        <article className="metric-card">
          <div className="metric-icon cyan"><BarChart3 /></div>
          <span className="metric-label">Dispozitive monitorizate</span>
          <div className="metric-value">{devices.length}<small>buc</small></div>
          <div className="metric-detail"><b>consum inregistrat prin Kafka</b></div>
        </article>
      </div>

      {/* Chart panel */}
      <section className="panel grid-full" style={{ padding: 0 }}>
        <div className="table-toolbar">
          <div className="toolbar-title">
            <BarChart3 />
            <strong>Consum Energetic Orar</strong>
          </div>
          <div className="toolbar-actions" style={{ gap: 8 }}>

            {/* Chart type toggle */}
            <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
              <button
                onClick={() => setChartType('bar')}
                style={{
                  padding: '6px 14px', fontSize: 11, fontWeight: 600,
                  background: chartType === 'bar' ? 'var(--accent-dim)' : 'transparent',
                  color: chartType === 'bar' ? 'var(--accent)' : 'var(--fg)',
                  borderRight: '1px solid var(--border)',
                }}
              >
                Bare
              </button>
              <button
                onClick={() => setChartType('line')}
                style={{
                  padding: '6px 14px', fontSize: 11, fontWeight: 600,
                  background: chartType === 'line' ? 'var(--accent-dim)' : 'transparent',
                  color: chartType === 'line' ? 'var(--accent)' : 'var(--fg)',
                }}
              >
                Linie
              </button>
            </div>

            {/* Date picker */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(52,215,162,.06)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px' }}>
              <Calendar style={{ width: 13, color: 'var(--accent)' }} />
              <input
                type="date"
                value={selectedDate}
                max={new Date().toISOString().split('T')[0]}
                onChange={e => setSelectedDate(e.target.value)}
                style={{
                  background: 'transparent', border: 'none', color: 'var(--fg)',
                  fontSize: 11, fontWeight: 500, cursor: 'pointer', outline: 'none',
                  colorScheme: 'dark',
                }}
              />
            </div>

            <button className="btn-secondary" onClick={handleRefresh} disabled={loading} style={{ padding: '6px 12px', fontSize: 11 }}>
              <RefreshCw style={{ width: 12, ...(loading ? { animation: 'spin 1s linear infinite' } : {}) }} />
              {loading ? 'Se incarca...' : 'Reimprospata'}
            </button>
          </div>
        </div>

        <div style={{ padding: '20px 24px 24px' }}>
          {/* Canvas chart */}
          <div style={{ position: 'relative', background: 'rgba(4,14,12,.5)', borderRadius: 12, border: '1px solid var(--border)', padding: '12px 8px 4px' }}>
            {loading && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(7,18,17,.7)', borderRadius: 12, zIndex: 2, fontSize: 12, color: 'var(--accent)' }}>
                Se incarca datele...
              </div>
            )}
            <canvas
              ref={canvasRef}
              width={900}
              height={320}
              style={{ width: '100%', height: 320, display: 'block' }}
            />
          </div>

          {/* Legenda */}
          <div style={{ display: 'flex', gap: 20, marginTop: 14, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: '#34d7a2' }} />
              <span style={{ fontSize: 11, color: 'rgba(150,212,191,0.6)' }}>Consum orar (kWh)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: '#f0bd54' }} />
              <span style={{ fontSize: 11, color: 'rgba(150,212,191,0.6)' }}>Ora de varf</span>
            </div>
            {totalKwh === 0 && !loading && (
              <span style={{ fontSize: 11, color: 'rgba(240,96,96,0.7)', marginLeft: 'auto' }}>
                Nu exista date pentru ziua selectata. Ruleaza simulatorul pentru a genera date.
              </span>
            )}
          </div>
        </div>
      </section>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
