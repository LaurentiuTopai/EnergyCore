import React, { useState } from 'react';
import { User, Mail, Lock, Eye, EyeOff, Zap, Loader2, Check, AlertCircle } from 'lucide-react';

export default function RegisterForm({ onSubmit, isLoading }) {
  const [username, setUsername]             = useState('');
  const [email, setEmail]                   = useState('');
  const [password, setPassword]             = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd]               = useState(false);

  const getStrength = (pass) => {
    if (!pass) return { score: 0, label: 'Necompletat' };
    let score = 0;
    if (pass.length >= 6)          score++;
    if (pass.length >= 10)         score++;
    if (/[A-Z]/.test(pass))        score++;
    if (/[0-9]/.test(pass))        score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    if (score <= 1) return { score, label: 'Slaba', color: 'var(--rose)' };
    if (score <= 3) return { score, label: 'Medie', color: 'var(--amber)' };
    return { score, label: 'Securizata', color: 'var(--accent)' };
  };

  const strength        = getStrength(password);
  const passwordsMatch  = password && confirmPassword && password === confirmPassword;
  const isFormValid     = username && email && password && confirmPassword && passwordsMatch;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isFormValid) return;
    onSubmit({ username, email, password });
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div className="form-group">
        <label className="form-label">Nume Utilizator</label>
        <div style={{ position: 'relative' }}>
          <User style={{ width: 15, position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#6d9288' }} />
          <input
            className="form-input"
            type="text"
            required
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="operator_energie"
            style={{ paddingLeft: 36 }}
          />
        </div>
      </div>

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
        <label className="form-label">Parola Acces Sistem</label>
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

        {password && (
          <div style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#6d9288', marginBottom: 4 }}>
              <span>Nivel protectie:</span>
              <span style={{ color: strength.color, fontWeight: 600 }}>{strength.label}</span>
            </div>
            <div style={{ display: 'flex', gap: 3, height: 3, borderRadius: 4, overflow: 'hidden' }}>
              {[1,2,3,4,5].map(l => (
                <div
                  key={l}
                  style={{
                    flex: 1, borderRadius: 4,
                    background: strength.score >= l ? strength.color : 'rgba(150,212,191,.1)',
                    transition: 'background .3s',
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="form-group">
        <label className="form-label">Confirma Parola</label>
        <div style={{ position: 'relative' }}>
          <Lock style={{ width: 15, position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#6d9288' }} />
          <input
            className="form-input"
            type={showPwd ? 'text' : 'password'}
            required
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="••••••••••••"
            style={{ paddingLeft: 36, paddingRight: 40, fontFamily: 'monospace' }}
          />
          {confirmPassword && (
            <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', display: 'flex' }}>
              {passwordsMatch
                ? <Check style={{ width: 15, color: 'var(--accent)' }} />
                : <AlertCircle style={{ width: 15, color: 'var(--rose)' }} />}
            </div>
          )}
        </div>
        {confirmPassword && !passwordsMatch && (
          <p style={{ fontSize: 10, color: 'var(--rose)', marginTop: 5 }}>Parolele introduse nu se potrivesc!</p>
        )}
      </div>

      <button
        type="submit"
        className="form-submit"
        disabled={isLoading || !isFormValid}
        style={{ background: 'linear-gradient(90deg, #34d7a2, #22cfe6)' }}
      >
        {isLoading ? (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Loader2 style={{ width: 16, animation: 'spin 1s linear infinite' }} />
            Se inregistreaza...
          </span>
        ) : (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Zap style={{ width: 16 }} />
            Creeaza Cont EMS
          </span>
        )}
      </button>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </form>
  );
}
