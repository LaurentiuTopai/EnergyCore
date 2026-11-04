import React, { useState } from 'react';
import { LogIn, UserPlus, Zap } from 'lucide-react';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';

export default function AuthCard({ onLogin, onRegister, isLoading }) {
  const [activeTab, setActiveTab] = useState('login');

  return (
    <div className="auth-card">
      {/* Header */}
      <div className="auth-header">
        <div className="auth-badge">
          <Zap />
          <span>Energy Management System</span>
        </div>
        <h1>
          {activeTab === 'login' ? 'Portal Monitorizare Energie' : 'Inregistrare Cont EMS'}
        </h1>
        <p className="auth-sub">
          {activeTab === 'login'
            ? 'Autentifica-te pentru acces la datele de consum si gestiune retea'
            : 'Creeaza un cont nou de utilizator in sistemul EMS'}
        </p>
      </div>

      {/* Tab switcher */}
      <div className="auth-tabs">
        <button
          className={`auth-tab${activeTab === 'login' ? ' active' : ''}`}
          onClick={() => setActiveTab('login')}
        >
          <LogIn />
          Autentificare
        </button>
        <button
          className={`auth-tab${activeTab === 'register' ? ' active' : ''}`}
          onClick={() => setActiveTab('register')}
        >
          <UserPlus />
          Inregistrare
        </button>
      </div>

      {/* Forms */}
      {activeTab === 'login' ? (
        <LoginForm onSubmit={onLogin} isLoading={isLoading} />
      ) : (
        <RegisterForm onSubmit={onRegister} isLoading={isLoading} />
      )}
    </div>
  );
}
