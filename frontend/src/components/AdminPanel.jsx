import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Users, Cpu, RefreshCw, Trash2, Edit, Save, X, MousePointerClick, Activity
} from 'lucide-react';
import SensorDashboard from './SensorDashboard';


export default function AdminPanel({ serverUrl, showToast }) {
  const [activeTab, setActiveTab]   = useState('users');
  const [users, setUsers]           = useState([]);
  const [devices, setDevices]       = useState([]);
  const [loading, setLoading]       = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isEditing, setIsEditing]   = useState(false);

  const [userEditForm, setUserEditForm]     = useState({ nume: '', prenume: '', adresa: '', varsta: '' });
  const [deviceEditForm, setDeviceEditForm] = useState({ name: '', max_hourly_energy_consumption: '' });

  const token = localStorage.getItem('token');

  const fetchData = async () => {
    setLoading(true);
    setSelectedItem(null);
    setIsEditing(false);
    try {
      if (activeTab === 'users') {
        const res = await fetch(`${serverUrl}/api/users/all`, {
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        });
        if (res.ok) { const data = await res.json(); setUsers(Array.isArray(data) ? data : []); }
      } else {
        const res = await fetch(`${serverUrl}/api/devices/all`, {
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        });
        if (res.ok) { const data = await res.json(); setDevices(Array.isArray(data) ? data : []); }
      }
    } catch (err) { console.error('Eroare la preluarea datelor Admin:', err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [activeTab]);

  const handleSelectRow = (item) => {
    setSelectedItem(item);
    setIsEditing(false);
    if (activeTab === 'users') {
      setUserEditForm({ nume: item.nume || '', prenume: item.prenume || '', adresa: item.adresa || '', varsta: item.varsta || '' });
    } else {
      setDeviceEditForm({ name: item.name || '', max_hourly_energy_consumption: item.max_hourly_energy_consumption || '' });
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    if (!window.confirm(`Sigur doresti sa stergi inregistrarea #${selectedItem.id}?`)) return;
    try {
      const url = activeTab === 'users'
        ? `${serverUrl}/api/users/${selectedItem.id}`
        : `${serverUrl}/api/devices/${selectedItem.id}`;
      const res = await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        showToast?.('info', 'Sters', `Inregistrarea #${selectedItem.id} a fost stearsa.`);
        setSelectedItem(null); setIsEditing(false); fetchData();
      } else {
        showToast?.('error', 'Eroare Stergere', await res.text());
      }
    } catch (err) { showToast?.('error', 'Eroare Retea', err.message); }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      let res;
      if (activeTab === 'users') {
        res = await fetch(`${serverUrl}/api/users/${selectedItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ ...userEditForm, varsta: parseInt(userEditForm.varsta, 10) || 0 }),
        });
      } else {
        res = await fetch(`${serverUrl}/api/devices/${selectedItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ name: deviceEditForm.name, max_hourly_energy_consumption: parseFloat(deviceEditForm.max_hourly_energy_consumption) || 0 }),
        });
      }
      if (res.ok) {
        showToast?.('success', 'Actualizat', `Inregistrarea #${selectedItem.id} a fost actualizata.`);
        setIsEditing(false); setSelectedItem(null); fetchData();
      } else {
        showToast?.('error', 'Eroare Actualizare', await res.text());
      }
    } catch (err) { showToast?.('error', 'Eroare Retea', err.message); }
  };

  /* Column templates */
  const userCols   = '60px 80px 1fr 1fr 1.5fr 70px';
  const deviceCols = '60px 80px 1fr 130px';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        {/* Tab switcher */}
        <div style={{ display: 'flex', gap: 6, padding: 5, background: 'rgba(0,0,0,.3)', borderRadius: 12, border: '1px solid var(--border)' }}>
          <button
            onClick={() => setActiveTab('users')}
            className={activeTab === 'users' ? 'btn-primary' : 'btn-ghost'}
            style={activeTab !== 'users' ? { color: '#6d9288', padding: '8px 14px', fontSize: 12 } : { fontSize: 12 }}
          >
            <Users style={{ width: 14 }} />
            Utilizatori
          </button>
          <button
            onClick={() => setActiveTab('devices')}
            className={activeTab === 'devices' ? 'btn-primary' : 'btn-ghost'}
            style={activeTab !== 'devices' ? { color: '#6d9288', padding: '8px 14px', fontSize: 12 } : { fontSize: 12 }}
          >
            <Cpu style={{ width: 14 }} />
            Dispozitive
          </button>
          <button
            onClick={() => setActiveTab('sensors')}
            className={activeTab === 'sensors' ? 'btn-primary' : 'btn-ghost'}
            style={activeTab !== 'sensors' ? { color: '#6d9288', padding: '8px 14px', fontSize: 12 } : { fontSize: 12 }}
          >
            <Activity style={{ width: 14 }} />
            Senzori
          </button>
        </div>

        {activeTab !== 'sensors' && (
          <button className="btn-secondary" onClick={fetchData} disabled={loading} style={{ fontSize: 12 }}>
            <RefreshCw style={{ width: 13, ...(loading ? { animation: 'spin 1s linear infinite' } : {}) }} />
            Reimprospateaza
          </button>
        )}
      </div>

      {/* Sensor tab renders its own full layout */}
      {activeTab === 'sensors' ? (
        <SensorDashboard />
      ) : (
      /* Main 3-col grid */
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16 }}>

        {/* Table panel */}
        <section className="panel no-pad" style={{ overflow: 'hidden' }}>
          <div className="table-toolbar">
            <div className="toolbar-title">
              {activeTab === 'users' ? <Users /> : <Cpu />}
              <strong>
                {activeTab === 'users'
                  ? `${users.length} utilizatori in sistem`
                  : `${devices.length} dispozitive conectate`}
              </strong>
            </div>
          </div>

          <div className="data-table" style={{ overflowX: 'auto', maxHeight: 520, overflowY: 'auto' }}>
            {/* Headers */}
            <div
              className="table-head-row"
              style={{ gridTemplateColumns: activeTab === 'users' ? userCols : deviceCols }}
            >
              <span>ID</span>
              <span>USER ID</span>
              {activeTab === 'users' ? (
                <><span>NUME</span><span>PRENUME</span><span>ADRESA</span><span>VARSTA</span></>
              ) : (
                <><span>NUME DISPOZITIV</span><span>CONSUM MAX/ORA</span></>
              )}
            </div>

            {/* Rows */}
            {activeTab === 'users' ? (
              users.length > 0 ? users.map(u => {
                const sel = selectedItem?.id === u.id;
                return (
                  <div
                    key={u.id}
                    className={`table-data-row${sel ? ' selected' : ''}`}
                    style={{ gridTemplateColumns: userCols }}
                    onClick={() => handleSelectRow(u)}
                  >
                    <span className="mono text-accent">#{u.id}</span>
                    <span className="mono text-cyan">#{u.user_id}</span>
                    <span style={{ color: '#e8f6f1' }}>{u.nume || '-'}</span>
                    <span style={{ color: '#e8f6f1' }}>{u.prenume || '-'}</span>
                    <span className="text-muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.adresa || '-'}</span>
                    <span className="text-muted">{u.varsta || '-'}</span>
                  </div>
                );
              }) : (
                <div style={{ padding: '32px', textAlign: 'center', color: '#4d6960', fontSize: 12 }}>
                  Nu exista utilizatori inregistrati in sistemul EMS.
                </div>
              )
            ) : (
              devices.length > 0 ? devices.map(d => {
                const sel = selectedItem?.id === d.id;
                return (
                  <div
                    key={d.id}
                    className={`table-data-row${sel ? ' selected-cyan' : ''}`}
                    style={{ gridTemplateColumns: deviceCols }}
                    onClick={() => handleSelectRow(d)}
                  >
                    <span className="mono text-accent">#{d.id}</span>
                    <span className="mono text-cyan">#{d.user_id}</span>
                    <span style={{ color: '#e8f6f1' }}>{d.name}</span>
                    <span className="text-amber mono">{d.max_hourly_energy_consumption} kWh/h</span>
                  </div>
                );
              }) : (
                <div style={{ padding: '32px', textAlign: 'center', color: '#4d6960', fontSize: 12 }}>
                  Nu exista dispozitive inregistrate in sistemul EMS.
                </div>
              )
            )}
          </div>
        </section>

        {/* Action panel */}
        <div className="action-panel">
          {selectedItem ? (
            <>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
                <div>
                  <p className="eyebrow" style={{ marginBottom: 4 }}>INREGISTRARE SELECTATA</p>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg)' }}>
                    {activeTab === 'users' ? 'Utilizator' : 'Dispozitiv'} #{selectedItem.id}
                  </h3>
                </div>
                <button className="icon-btn" onClick={() => { setSelectedItem(null); setIsEditing(false); }}>
                  <X />
                </button>
              </div>

              {/* Action buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
                <button className="btn-danger" onClick={handleDelete} style={{ justifyContent: 'center', padding: '9px' }}>
                  <Trash2 style={{ width: 13 }} />
                  Sterge
                </button>
                <button
                  className={isEditing ? 'btn-secondary' : 'btn-primary'}
                  onClick={() => setIsEditing(!isEditing)}
                  style={{ justifyContent: 'center', padding: '9px', fontSize: 12 }}
                >
                  <Edit style={{ width: 13 }} />
                  {isEditing ? 'Anuleaza' : 'Actualizeaza'}
                </button>
              </div>

              {/* Preview or form */}
              {isEditing ? (
                <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <p className="eyebrow" style={{ marginBottom: 6 }}>CAMPURI DE MODIFICAT</p>
                  {activeTab === 'users' ? (
                    <>
                      <div>
                        <label className="field-label">Nume</label>
                        <input className="field-input" type="text" required value={userEditForm.nume}
                          onChange={e => setUserEditForm({ ...userEditForm, nume: e.target.value })} />
                      </div>
                      <div>
                        <label className="field-label">Prenume</label>
                        <input className="field-input" type="text" required value={userEditForm.prenume}
                          onChange={e => setUserEditForm({ ...userEditForm, prenume: e.target.value })} />
                      </div>
                      <div>
                        <label className="field-label">Adresa</label>
                        <input className="field-input" type="text" required value={userEditForm.adresa}
                          onChange={e => setUserEditForm({ ...userEditForm, adresa: e.target.value })} />
                      </div>
                      <div>
                        <label className="field-label">Varsta</label>
                        <input className="field-input" type="number" required value={userEditForm.varsta}
                          onChange={e => setUserEditForm({ ...userEditForm, varsta: e.target.value })} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="field-label">Nume Dispozitiv</label>
                        <input className="field-input" type="text" required value={deviceEditForm.name}
                          onChange={e => setDeviceEditForm({ ...deviceEditForm, name: e.target.value })} />
                      </div>
                      <div>
                        <label className="field-label">Consum Max Orar (kWh/h)</label>
                        <input className="field-input" type="number" step="0.1" required value={deviceEditForm.max_hourly_energy_consumption}
                          onChange={e => setDeviceEditForm({ ...deviceEditForm, max_hourly_energy_consumption: e.target.value })} />
                      </div>
                    </>
                  )}
                  <button type="submit" className="btn-primary" style={{ marginTop: 6, justifyContent: 'center' }}>
                    <Save style={{ width: 13 }} />
                    Salveaza Modificarile
                  </button>
                </form>
              ) : (
                <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,.04)', border: '1px solid var(--border)', fontSize: 11 }}>
                  <p className="eyebrow" style={{ marginBottom: 10 }}>DETALII CURENTE</p>
                  {activeTab === 'users' ? (
                    <>
                      <p style={{ color: 'var(--fg)', fontWeight: 700, marginBottom: 6 }}>{selectedItem.nume} {selectedItem.prenume}</p>
                      <p style={{ color: '#a2b9b1', marginBottom: 4 }}>Varsta: {selectedItem.varsta || '-'}</p>
                      <p style={{ color: '#a2b9b1', marginBottom: 4 }}>Auth ID: <span className="mono text-cyan">#{selectedItem.user_id}</span></p>
                      <p style={{ color: '#6d9288', fontSize: 10 }}>Adresa: {selectedItem.adresa || '-'}</p>
                    </>
                  ) : (
                    <>
                      <p style={{ color: 'var(--fg)', fontWeight: 700, marginBottom: 6 }}>{selectedItem.name}</p>
                      <p className="mono text-amber" style={{ marginBottom: 4 }}>Consum: {selectedItem.max_hourly_energy_consumption} kWh/h</p>
                      <p className="mono text-cyan" style={{ fontSize: 10 }}>Proprietar (User ID): #{selectedItem.user_id}</p>
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="empty-hint">
              <MousePointerClick />
              <div>
                <p style={{ fontWeight: 700, color: '#6d9288', marginBottom: 6 }}>Selecteaza un rand</p>
                <p>Click pe o linie din tabel pentru a activa optiunile de Stergere sau Actualizare.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
