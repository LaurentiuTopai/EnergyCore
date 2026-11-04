import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Zap, Loader2 } from 'lucide-react';

export default function LoginForm({ onSubmit, isLoading }) {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !password) return;
    onSubmit({ email, password });
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div className="form-group">
        <label className="form-label">Adresa Email</label>
        <div style={{ position: 'relative' }}>
          <Mail style={{ width: 15, position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#6d9288' }} />
          <input
            className="form-input"
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="operator@energycore.ro"
            style={{ paddingLeft: 36 }}
          />
        </div>
      </div>

      <div className="form-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <label className="form-label" style={{ margin: 0 }}>Parola Acces</label>
          <button
            type="button"
            style={{ fontSize: 10, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}
            onClick={() => alert('Contacteaza administratorul EMS pentru resetare acces.')}
          >
            Resetare parola?
          </button>
        </div>
        <div style={{ position: 'relative' }}>
          <Lock style={{ width: 15, position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#6d9288' }} />
          <input
            className="form-input"
            type={showPwd ? 'text' : 'password'}
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••••••"
            style={{ paddingLeft: 36, paddingRight: 40, fontFamily: 'monospace' }}
          />
          <button
            type="button"
            onClick={() => setShowPwd(!showPwd)}
            style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: '#6d9288', background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}
            tabIndex={-1}
          >
            {showPwd ? <EyeOff style={{ width: 15 }} /> : <Eye style={{ width: 15 }} />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        className="form-submit"
        disabled={isLoading || !email || !password}
      >
        {isLoading ? (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Loader2 style={{ width: 16, animation: 'spin 1s linear infinite' }} />
            Se autentifica...
          </span>
        ) : (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Zap style={{ width: 16 }} />
            Autentificare Dispecerat
          </span>
        )}
      </button>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </form>
  );
}
