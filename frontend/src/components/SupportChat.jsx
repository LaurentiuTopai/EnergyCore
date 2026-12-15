import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';

// Fereastra de chat cu chatbot-ul de suport (prin websocket-service).
export default function SupportChat({ messages, onSend, connected }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, open]);

  const submit = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || !connected) return;
    onSend(t);
    setText('');
  };

  const box = {
    position: 'fixed', right: 24, bottom: 88, width: 340, height: 440, zIndex: 50,
    display: 'flex', flexDirection: 'column', borderRadius: 14, overflow: 'hidden',
    background: 'rgba(12,18,28,0.96)', border: '1px solid rgba(255,255,255,0.08)',
    boxShadow: '0 12px 40px rgba(0,0,0,0.5)', color: '#e6edf3', fontSize: 14,
  };
  const bubble = (mine) => ({
    alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', padding: '8px 12px',
    borderRadius: 12, whiteSpace: 'pre-wrap',
    background: mine ? 'var(--accent, #22c55e)' : 'rgba(255,255,255,0.07)',
    color: mine ? '#04130a' : 'inherit',
  });

  return (
    <>
      {open && (
        <div style={box} role="dialog" aria-label="Chat suport">
          <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <span className={`status-dot ${connected ? '' : 'offline'}`} />
            <strong style={{ flex: 1 }}>Suport EnergyCore</strong>
            <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Inchide chat"><X /></button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {messages.length === 0 && (
              <div style={{ opacity: 0.6 }}>Scrie o intrebare. Ex: "cum adaug un dispozitiv?" sau "ajutor".</div>
            )}
            {messages.map((m, i) => <div key={i} style={bubble(m.from === 'me')}>{m.text}</div>)}
            <div ref={endRef} />
          </div>
          <form onSubmit={submit} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={connected ? 'Scrie un mesaj...' : 'Se conecteaza...'}
              aria-label="Mesaj"
              style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', color: 'inherit' }}
            />
            <button className="icon-btn" type="submit" disabled={!connected} aria-label="Trimite"><Send /></button>
          </form>
        </div>
      )}
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="Chat suport"
        style={{
          position: 'fixed', right: 24, bottom: 24, width: 52, height: 52, borderRadius: '50%', zIndex: 50,
          display: 'grid', placeItems: 'center', border: 'none', cursor: 'pointer',
          background: 'var(--accent, #22c55e)', color: '#04130a', boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        }}
      >
        <MessageCircle />
      </button>
    </>
  );
}
