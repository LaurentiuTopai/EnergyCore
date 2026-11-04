import React, { useState, useEffect } from 'react';
import {
  Zap, UserCheck, Edit3, Save, Plus, Trash2,
  Cpu, AlertCircle, Activity, Gauge, Network,
  ArrowUpRight, ChevronDown, MoreHorizontal,
} from 'lucide-react';

export default function Dashboard({ user, serverUrl, onProfileUpdated, showToast }) {
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ nume: '', prenume: '', adresa: '', varsta: '' });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [devices, setDevices]             = useState([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [newDevice, setNewDevice]         = useState({ name: '', max_hourly_energy_consumption: '' });
  const [isAddingDevice, setIsAddingDevice] = useState(false);

  useEffect(() => {
    if (user.profile) {
      setProfileForm({
        nume:    user.profile.nume    || '',
        prenume: user.profile.prenume || '',
        adresa:  user.profile.adresa  || '',
        varsta:  user.profile.varsta  || '',
      });
    }
  }, [user.profile]);

  const fetchUserDevices = async () => {
    if (!user.token) return;
    setLoadingDevices(true);
    try {
      const res = await fetch(`${serverUrl}/api/devices`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
      });
      if (res.ok) { const data = await res.json(); setDevices(Array.isArray(data) ? data : []); }
    } catch (err) { console.error('Eroare la incarcarea dispozitivelor:', err); }
    finally { setLoadingDevices(false); }
  };

  useEffect(() => { fetchUserDevices(); }, [user.token]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSavingProfile(true);
    const method = user.profile ? 'PUT' : 'POST';
    try {
      const res = await fetch(`${serverUrl}/api/users/profile`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ ...profileForm, varsta: parseInt(profileForm.varsta, 10) || 0 }),
      });
      if (!res.ok) throw new Error(await res.text() || 'Eroare la salvarea profilului');
      showToast?.('success', 'Profil Salvat', 'Datele profilului au fost inregistrate!');
      setIsEditingProfile(false);
      onProfileUpdated?.();
    } catch (err) {
      showToast?.('error', 'Eroare Profil', err.message);
    } finally { setIsSavingProfile(false); }
  };

  const handleAddDevice = async (e) => {
    e.preventDefault();
    if (!newDevice.name || !newDevice.max_hourly_energy_consumption) return;
    setIsAddingDevice(true);
    try {
      const res = await fetch(`${serverUrl}/api/devices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ name: newDevice.name, max_hourly_energy_consumption: parseFloat(newDevice.max_hourly_energy_consumption) || 0 }),
      });
      if (!res.ok) throw new Error(await res.text() || 'Eroare la adaugarea dispozitivului');
      showToast?.('success', 'Dispozitiv Adaugat', `Contorul "${newDevice.name}" a fost salvat!`);
      setNewDevice({ name: '', max_hourly_energy_consumption: '' });
      fetchUserDevices();
    } catch (err) {
      showToast?.('error', 'Eroare Dispozitiv', err.message);
    } finally { setIsAddingDevice(false); }
  };

  const handleDeleteDevice = async (deviceId) => {
    try {
      const res = await fetch(`${serverUrl}/api/devices/${deviceId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!res.ok) throw new Error('Eroare la stergerea dispozitivului');
      showToast?.('info', 'Sters', 'Dispozitivul a fost eliminat.');
      fetchUserDevices();
    } catch (err) { showToast?.('error', 'Eroare Stergere', err.message); }
  };

  const hasProfile = Boolean(user.profile);

  return (
    <div className="dashboard-grid">

      {/* ---- Metrics row ---- */}
      <div className="grid-full metrics-grid">
        <MetricCard
          icon={<Gauge />}
          label="Consum total"
          value={devices.length > 0 ? devices.reduce((s, d) => s + (d.max_hourly_energy_consumption || 0), 0).toFixed(1) : '0'}
          unit="kWh/h"
          trend="total"
          detail="suma dispozitivelor inregistrate"
        />
        <MetricCard
          icon={<Zap />}
          label="Dispozitive active"
          value={String(devices.length)}
          unit="buc"
          trend="monitorizate"
          detail="contoare inteligente conectate"
          tone="cyan"
        />
        <MetricCard
          icon={<Activity />}
          label="Stare profil"
          value={hasProfile ? '100' : '50'}
          unit="%"
          trend={hasProfile ? 'complet' : 'incomplet'}
          detail={hasProfile ? 'profil configurat' : 'completare necesara'}
          tone={hasProfile ? 'emerald' : 'amber'}
        />
      </div>

      {/* ---- Profil utilizator ---- */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">USER SERVICE</p>
            <h2>Profil Utilizator</h2>
          </div>
          {hasProfile && !isEditingProfile && (
            <button className="btn-secondary" onClick={() => setIsEditingProfile(true)} style={{ padding: '7px 12px', fontSize: 11 }}>
              <Edit3 style={{ width: 13 }} />
              Editeaza
            </button>
          )}
        </div>

        {!hasProfile && !isEditingProfile && (
          <div className="alert-box">
            <AlertCircle />
            <div>
              <div className="ab-title">Profil Incomplet</div>
              <div className="ab-body">Completeaza datele personale pentru a finaliza configurarea contului EMS.</div>
            </div>
          </div>
        )}

        {hasProfile && !isEditingProfile ? (
          <div className="info-grid">
            <div className="info-cell">
              <span className="ic-label">Nume si Prenume</span>
              <span className="ic-value">{user.profile.nume} {user.profile.prenume}</span>
            </div>
            <div className="info-cell">
              <span className="ic-label">Varsta</span>
              <span className="ic-value">{user.profile.varsta ? `${user.profile.varsta} ani` : 'Nespecificat'}</span>
            </div>
            <div className="info-cell full">
              <span className="ic-label">Adresa Inregistrata</span>
              <span className="ic-value accent">{user.profile.adresa || 'Fara adresa specificata'}</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveProfile}>
            <div className="form-grid-2" style={{ marginBottom: 12 }}>
              <div>
                <label className="field-label">Nume</label>
                <input
                  className="field-input" type="text" required
                  placeholder="Ex: Popescu"
                  value={profileForm.nume}
                  onChange={e => setProfileForm({ ...profileForm, nume: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Prenume</label>
                <input
                  className="field-input" type="text" required
                  placeholder="Ex: Ion"
                  value={profileForm.prenume}
                  onChange={e => setProfileForm({ ...profileForm, prenume: e.target.value })}
                />
              </div>
            </div>
            <div className="form-grid-21" style={{ marginBottom: 18 }}>
              <div style={{ gridColumn: '1 / 3' }}>
                <label className="field-label">Adresa Domiciliu</label>
                <input
                  className="field-input" type="text" required
                  placeholder="Ex: Str. Principala nr. 10, Bucuresti"
                  value={profileForm.adresa}
                  onChange={e => setProfileForm({ ...profileForm, adresa: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Varsta</label>
                <input
                  className="field-input" type="number" required min="1" max="120"
                  placeholder="30"
                  value={profileForm.varsta}
                  onChange={e => setProfileForm({ ...profileForm, varsta: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              {hasProfile && (
                <button type="button" className="btn-secondary" onClick={() => setIsEditingProfile(false)}>
                  Anuleaza
                </button>
              )}
              <button type="submit" className="btn-primary" disabled={isSavingProfile}>
                <Save style={{ width: 14 }} />
                {isSavingProfile ? 'Se salveaza...' : 'Salveaza Profilul'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* ---- Stare sisteme ---- */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">INFRASTRUCTURA</p>
            <h2>Stare Servicii</h2>
          </div>
          <button className="icon-btn"><MoreHorizontal /></button>
        </div>

        <div className="system-status">
          <div className="status-row">
            <div className="status-icon"><Cpu /></div>
            <span className="sr-label">Device Service (:8082)</span>
            <span className="sr-value"><i />Operational</span>
          </div>
          <div className="status-row">
            <div className="status-icon"><Network /></div>
            <span className="sr-label">User Service (:8081)</span>
            <span className="sr-value"><i />Operational</span>
          </div>
          <div className="status-row">
            <div className="status-icon"><Activity /></div>
            <span className="sr-label">Auth Service (:8083)</span>
            <span className="sr-value"><i />Operational</span>
          </div>
        </div>

        <button className="btn-ghost">
          Vezi jurnalul de activitate <ArrowUpRight style={{ width: 12 }} />
        </button>
      </section>

      {/* ---- Dispozitive ---- */}
      <section className="panel grid-full no-pad">
        <div className="table-toolbar">
          <div className="toolbar-title">
            <Cpu />
            <strong>{devices.length} Dispozitive Inregistrate</strong>
          </div>
          <div className="toolbar-actions">
            <button className="btn-secondary" onClick={fetchUserDevices} disabled={loadingDevices}>
              <Activity style={{ width: 13 }} />
              {loadingDevices ? 'Se incarca...' : 'Reimprospateaza'}
            </button>
          </div>
        </div>

        {/* Add device form */}
        <div style={{ padding: '16px 22px', borderBottom: '1px solid var(--border)' }}>
          <form onSubmit={handleAddDevice}>
            <p className="eyebrow" style={{ marginBottom: 10 }}>ADAUGA CONTOR / DISPOZITIV NOU</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                className="field-input"
                type="text"
                required
                placeholder="Nume dispozitiv (ex: Pompa Caldura)"
                value={newDevice.name}
                onChange={e => setNewDevice({ ...newDevice, name: e.target.value })}
                style={{ flex: '1 1 200px' }}
              />
              <input
                className="field-input"
                type="number"
                step="0.1"
                required
                placeholder="Consum max kWh/h"
                value={newDevice.max_hourly_energy_consumption}
                onChange={e => setNewDevice({ ...newDevice, max_hourly_energy_consumption: e.target.value })}
                style={{ flex: '1 1 150px' }}
              />
              <button type="submit" className="btn-primary" disabled={isAddingDevice}>
                <Plus style={{ width: 14 }} />
                {isAddingDevice ? 'Se adauga...' : 'Adauga'}
              </button>
            </div>
          </form>
        </div>

        {/* Device table */}
        <div className="data-table">
          <div className="table-head-row" style={{ gridTemplateColumns: '2fr 1.5fr 1fr 40px' }}>
            <span>DISPOZITIV</span>
            <span>CONSUM MAX / ORA</span>
            <span>STARE</span>
            <span />
          </div>

          {devices.length > 0 ? (
            devices.map(d => (
              <div
                key={d.id}
                className="table-data-row"
                style={{ gridTemplateColumns: '2fr 1.5fr 1fr 40px' }}
              >
                <div className="person-cell">
                  <div className="device-icon-box cyan" style={{ width: 28, height: 28, borderRadius: 7 }}>
                    <Zap style={{ width: 13 }} />
                  </div>
                  <div>
                    <strong style={{ color: '#e8f6f1', fontSize: 12, display: 'block' }}>{d.name}</strong>
                    <span style={{ color: '#719087', fontSize: 10 }}>ID: #{d.id} · Owner: #{d.user_id}</span>
                  </div>
                </div>
                <span className="text-amber mono">{d.max_hourly_energy_consumption} kWh/h</span>
                <span className="status-badge"><i />Monitorizat</span>
                <button
                  className="icon-btn"
                  style={{ color: 'var(--rose)' }}
                  onClick={() => handleDeleteDevice(d.id)}
                  title="Sterge dispozitiv"
                >
                  <Trash2 style={{ width: 14 }} />
                </button>
              </div>
            ))
          ) : (
            <div style={{ padding: '32px', textAlign: 'center', color: '#4d6960', fontSize: 12 }}>
              Nu ai niciun dispozitiv inregistrat in sistemul EMS.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function MetricCard({ icon, label, value, unit, trend, detail, tone = 'emerald' }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone !== 'emerald' ? tone : ''}`}>{icon}</div>
      <span className="metric-label">{label}</span>
      <div className="metric-value">{value}<small>{unit}</small></div>
      <div className="metric-detail"><b>{trend}</b> {detail}</div>
    </article>
  );
}
