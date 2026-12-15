import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Zap, LayoutDashboard, Network, ShieldCheck,
  Settings, BarChart3, ChevronDown, Bell, Search,
  RefreshCw, Activity, Menu, PanelLeft, MoreHorizontal,
  Server, Cpu, Database,
} from 'lucide-react';
import AuthCard from './components/AuthCard';
import Dashboard from './components/Dashboard';
import AdminPanel from './components/AdminPanel';
import ServerStatusModal from './components/ServerStatusModal';
import Toast from './components/Toast';
import EnergyChart from './components/EnergyChart';
import SupportChat from './components/SupportChat';

const WS_URL = `ws://${window.location.hostname}:8085/ws`;


export default function App() {
  const [serverUrl]     = useState(`http://${window.location.hostname}:8000`);
  const [serverStatus, setServerStatus] = useState('checking');
  const [latency, setLatency]           = useState(null);
  const [isServerModalOpen, setIsServerModalOpen] = useState(false);
  const [toast, setToast]               = useState(null);
  const [user, setUser]                 = useState(null);
  const [activeView, setActiveView]     = useState('dashboard');
  const [isLoading, setIsLoading]       = useState(false);
  const [sidebarOpen, setSidebarOpen]   = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [wsConnected, setWsConnected]   = useState(false);
  const wsRef = useRef(null);

  const showToast = (type, title, message) => setToast({ type, title, message });

  /* ---- Websocket: alerte supraconsum + chat suport ---- */
  useEffect(() => {
    if (!user?.token) return;
    let closed = false;
    let retry;
    const connect = () => {
      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(user.token)}`);
      wsRef.current = ws;
      ws.onopen = () => setWsConnected(true);
      ws.onmessage = (e) => {
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }
        if (msg.type === 'alert') {
          showToast('warning', 'Supraconsum detectat',
            `${msg.device_name || 'Dispozitiv #' + msg.device_id}: ${Number(msg.hourly_kwh).toFixed(2)} kWh in ora curenta (limita ${msg.max_kwh} kWh)`);
        } else if (msg.type === 'chat') {
          setChatMessages(m => [...m, { from: msg.from, text: msg.text }]);
        }
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) retry = setTimeout(connect, 3000);
      };
    };
    connect();
    return () => { closed = true; clearTimeout(retry); wsRef.current?.close(); };
  }, [user?.token]);

  const sendChat = (text) => {
    setChatMessages(m => [...m, { from: 'me', text }]);
    wsRef.current?.send(JSON.stringify({ type: 'chat', text }));
  };

  /* ---- Server health check ---- */
  const checkServerConnection = useCallback(async (targetUrl = serverUrl) => {
    setServerStatus('checking');
    const t0 = performance.now();
    try {
      const ctrl = new AbortController();
      const tid  = setTimeout(() => ctrl.abort(), 4000);
      const res  = await fetch(`${targetUrl}/api/health`, { signal: ctrl.signal });
      clearTimeout(tid);
      if (res.ok) { setServerStatus('online');  setLatency(Math.round(performance.now() - t0)); }
      else         { setServerStatus('offline'); setLatency(null); }
    } catch { setServerStatus('offline'); setLatency(null); }
  }, [serverUrl]);

  useEffect(() => {
    checkServerConnection();
    const id = setInterval(checkServerConnection, 10000);
    return () => clearInterval(id);
  }, [checkServerConnection]);

  /* ---- Restore session ---- */
  useEffect(() => {
    const token = localStorage.getItem('token');
    const email = localStorage.getItem('user_email');
    if (token && email) {
      setUser({ email, id: localStorage.getItem('user_id'), role: localStorage.getItem('user_role'), token });
      fetchProfile(token);
    }
  }, []);

  const fetchProfile = async (token) => {
    try {
      const res = await fetch(`${serverUrl}/api/users/profile`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const profile = await res.json();
        setUser(prev => prev ? { ...prev, profile } : prev);
      }
    } catch { /* silent */ }
  };

  /* ---- Auth handlers ---- */
  const handleLogin = async ({ email, password }) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${serverUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(await res.text() || 'Autentificare esuata');
      const data = await res.json();
      localStorage.setItem('token',      data.token);
      localStorage.setItem('user_email', data.email || email);
      if (data.user_id) localStorage.setItem('user_id',   data.user_id);
      if (data.role)    localStorage.setItem('user_role',  data.role);
      const u = { email: data.email || email, id: data.user_id, role: data.role, token: data.token };
      setUser(u);
      fetchProfile(data.token);
      showToast('success', 'Autentificare Reusita', data.message || 'Bun venit in sistemul EMS');
    } catch (err) {
      showToast('error', 'Eroare Autentificare', err.message || 'Nu s-a putut efectua autentificarea.');
    } finally { setIsLoading(false); }
  };

  const handleLogout = () => {
    ['token','user_email','user_id','user_role'].forEach(k => localStorage.removeItem(k));
    setUser(null);
    setChatMessages([]);
    setActiveView('dashboard');
    showToast('info', 'Deconectat', 'Sesiunea a fost incheiata cu succes.');
  };

  const handleRegister = async ({ username, email, password }) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${serverUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      });
      if (!res.ok) throw new Error(await res.text() || 'Inregistrare esuata');
      const data = await res.json();
      showToast('success', 'Cont Creat', `Utilizatorul ${data.username || username} a fost inregistrat.`);
    } catch (err) {
      showToast('error', 'Eroare Inregistrare', err.message || 'Nu s-a putut crea contul.');
    } finally { setIsLoading(false); }
  };

  /* ---- Nav helpers ---- */
  const navigate = (view) => { setActiveView(view); setSidebarOpen(false); };

  const statusDotClass =
    serverStatus === 'online'  ? '' :
    serverStatus === 'offline' ? 'offline' : 'checking';

  const statusLabel =
    serverStatus === 'online'  ? `Dispecerat online${latency !== null ? ` ${latency}ms` : ''}` :
    serverStatus === 'offline' ? 'Server Offline' : 'Se verifica...';

  const pageTitle =
    activeView === 'dashboard' ? 'Prezentare Generala' :
    activeView === 'admin'     ? 'Panou Administrare'  :
    activeView === 'consum'    ? 'Consum Energetic'    : 'Prezentare Generala';


  const userInitials = user?.email
    ? user.email.substring(0, 2).toUpperCase()
    : 'EMS';

  /* ---- Not logged in: show auth in sidebar layout still ---- */
  if (!user) {
    return (
      <div className="app-shell">
        <div className="video-layer" aria-hidden="true">
          <video autoPlay muted loop playsInline>
            <source src="https://cdn.coverr.co/videos/coverr-a-power-plant-1573/1080p.mp4" type="video/mp4" />
          </video>
        </div>
        <div className="ambient-grid" aria-hidden="true" />

        <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div className="auth-shell">
            <AuthCard onLogin={handleLogin} onRegister={handleRegister} isLoading={isLoading} />
          </div>
        </div>

        <Toast toast={toast} onClose={() => setToast(null)} />

        <ServerStatusModal
          isOpen={isServerModalOpen}
          onClose={() => setIsServerModalOpen(false)}
          serverUrl={serverUrl}
          status={serverStatus}
          latency={latency}
          onCheckConnection={() => checkServerConnection()}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Background layers */}
      <div className="video-layer" aria-hidden="true">
        <video autoPlay muted loop playsInline>
          <source src="https://cdn.coverr.co/videos/coverr-a-power-plant-1573/1080p.mp4" type="video/mp4" />
        </video>
      </div>
      <div className="ambient-grid" aria-hidden="true" />

      {/* Toast */}
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* Sidebar */}
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        {/* Brand */}
        <div className="brand-block">
          <div className="brand-mark"><Zap /></div>
          <div className="brand-name">
            <strong>ENERGY<span>CORE</span></strong>
            <small>ENERGY MANAGEMENT SYSTEM</small>
          </div>
          <button className="icon-btn mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Inchide meniu">
            <PanelLeft />
          </button>
        </div>

        {/* Workspace pill */}
        <div className="workspace-pill">
          <span className={`status-dot ${statusDotClass}`} />
          <div>
            <small>SISTEM ACTIV</small>
            <strong>Dispecerat central</strong>
          </div>
          <ChevronDown />
        </div>

        {/* Nav */}
        <nav className="main-nav" aria-label="Navigatie principala">
          <p className="nav-label">OPERARE</p>
          <button
            className={`nav-item${activeView === 'dashboard' ? ' active' : ''}`}
            onClick={() => navigate('dashboard')}
          >
            <LayoutDashboard />
            <span>Prezentare Generala</span>
          </button>
          <button className="nav-item"><Network /><span>Retea</span></button>
          <button
            className={`nav-item${activeView === 'consum' ? ' active' : ''}`}
            onClick={() => navigate('consum')}
          >
            <BarChart3 />
            <span>Consum Energetic</span>
          </button>

          {user.role === 'Admin' && (
            <>
              <p className="nav-label">ADMINISTRARE</p>
              <button
                className={`nav-item${activeView === 'admin' ? ' active' : ''}`}
                onClick={() => navigate('admin')}
              >
                <ShieldCheck />
                <span>Panou Admin</span>
                <span className="nav-badge">A</span>
              </button>
            </>
          )}

          <p className="nav-label">SETARI</p>
          <button className="nav-item"><Settings /><span>Setari Sistem</span></button>
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="help-card">
            <Activity />
            <div>
              <strong>Sistem operational</strong>
              <p>Toate serviciile functioneaza</p>
            </div>
          </div>
          <div className="user-chip">
            <div className="avatar">{userInitials}</div>
            <div className="uc-info">
              <strong>{user.email}</strong>
              <span>{user.role || 'Utilizator'}</span>
            </div>
            <div className="uc-actions">
              <button
                className="icon-btn"
                onClick={handleLogout}
                title="Deconectare"
                style={{ color: 'var(--rose)' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                  <polyline points="16 17 21 12 16 7"/>
                  <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <section className="content-area">
        {/* Topbar */}
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Deschide meniu">
            <Menu />
          </button>
          <div className="breadcrumbs">
            <span>ENERGYCORE</span>
            <ChevronDown />
            <strong>{pageTitle}</strong>
          </div>
          <div className="top-actions">
            <button className="icon-btn"><Search /></button>
            <button className="icon-btn has-dot"><Bell /></button>
            <button
              className="conn-pill"
              onClick={() => setIsServerModalOpen(true)}
              title="Detalii conexiune server"
            >
              <span className={`status-dot ${statusDotClass}`} />
              <span>{statusLabel}</span>
            </button>
            <button
              className="icon-btn"
              onClick={() => { checkServerConnection(); showToast('info', 'Verificare conexiune', 'Se testeaza conexiunea cu serverul...'); }}
              title="Reimprospateaza conexiunea"
            >
              <RefreshCw style={{ width: 15, height: 15, ...(serverStatus === 'checking' ? { animation: 'spin 1s linear infinite' } : {}) }} />
            </button>
          </div>
        </header>

        {/* Page content */}
        <div className="page-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">SISTEM EMS v2.0</p>
              <h1>{pageTitle}</h1>
              <p className="heading-copy">
                {activeView === 'admin'
                  ? 'Gestioneaza utilizatorii si dispozitivele din sistem.'
                  : 'Monitorizeaza si gestioneaza infrastructura energetica.'}
              </p>
            </div>
            <button
              className="btn-secondary"
              onClick={() => { checkServerConnection(); showToast('info', 'Reimprospatare', 'Datele sunt actualizate...'); }}
            >
              <RefreshCw />
              Reimprospateaza
            </button>
          </div>

          {activeView === 'admin' ? (
            <AdminPanel serverUrl={serverUrl} showToast={showToast} />
          ) : activeView === 'consum' ? (
            <EnergyChart user={user} serverUrl={serverUrl} showToast={showToast} />
          ) : (
            <Dashboard
              user={user}
              onLogout={handleLogout}
              serverUrl={serverUrl}
              onProfileUpdated={() => user?.token && fetchProfile(user.token)}
              showToast={showToast}
            />
          )}
        </div>
      </section>

      {/* Server modal */}
      <ServerStatusModal
        isOpen={isServerModalOpen}
        onClose={() => setIsServerModalOpen(false)}
        serverUrl={serverUrl}
        status={serverStatus}
        latency={latency}
        onCheckConnection={() => checkServerConnection()}
      />

      <SupportChat messages={chatMessages} onSend={sendChat} connected={wsConnected} />

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
