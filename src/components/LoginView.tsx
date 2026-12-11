import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import {
  APP_BRAND_NAME,
  BRIGADES,
  DESIGNATED_ADMIN_BRIGADE_ID,
  DESIGNATED_ADMIN_NAME,
  FIRE_RANKS,
  LOCAL_BRIGADES,
  isDesignatedMartinBehrens,
} from '../data/warnowWest';
import {
  isMartinBehrensAdminClaimed,
  isSystemBootstrapped,
  loginWithUsernameAndPassword,
  registerWithUsernameAndPassword,
  requestPasswordReset,
} from '../lib/firestoreService';
import { BrigadeId, UserProfile } from '../types';
import { RegionalStatusPanel } from './RegionalStatusPanel';

type AuthMode = 'login' | 'register' | 'reset';

interface LoginViewProps {
  authError: string | null;
  onRegisteredProfile: (profile: UserProfile) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  authError,
  onRegisteredProfile,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [bootstrapped, setBootstrapped] = useState<boolean>(true);
  const [martinClaimed, setMartinClaimed] = useState<boolean>(true);

  // Shared / Login state (default FF Stäbelow)
  const [brigadeId, setBrigadeId] = useState<BrigadeId>(DESIGNATED_ADMIN_BRIGADE_ID);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Registration state
  const [displayName, setDisplayName] = useState('');
  const [rank, setRank] = useState(FIRE_RANKS[0]);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Reset state
  const [resetEmail, setResetEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const [done, claimed] = await Promise.all([
        isSystemBootstrapped(),
        isMartinBehrensAdminClaimed(),
      ]);
      setBootstrapped(done);
      setMartinClaimed(claimed);
      if (!done) {
        setBrigadeId(DESIGNATED_ADMIN_BRIGADE_ID);
        setDisplayName(DESIGNATED_ADMIN_NAME);
        setUsername('martin.behrens');
        setRank('Brandmeister / -in');
      }
    })();
  }, []);

  const isMartinInput = isDesignatedMartinBehrens(displayName, username);

  useEffect(() => {
    if (mode === 'register' && isMartinInput && brigadeId !== DESIGNATED_ADMIN_BRIGADE_ID) {
      setBrigadeId(DESIGNATED_ADMIN_BRIGADE_ID);
    } else if (mode === 'register' && brigadeId === 'amt') {
      setBrigadeId('kritzmow');
    }
  }, [mode, isMartinInput, brigadeId]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await loginWithUsernameAndPassword(brigadeId, username, password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 6) {
      setErrorMsg('Das Passwort muss mindestens 6 Zeichen lang sein.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Die beiden Passwörter stimmen nicht überein.');
      return;
    }
    if (!email.includes('@')) {
      setErrorMsg('Bitte geben Sie eine gültige E-Mail-Adresse zur Passwort-Rücksetzung an.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await registerWithUsernameAndPassword({
        username,
        displayName,
        rank,
        brigadeId: isMartinInput ? DESIGNATED_ADMIN_BRIGADE_ID : brigadeId,
        email,
        phone,
        password,
      });
      onRegisteredProfile(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registrierung fehlgeschlagen.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const sentTo = await requestPasswordReset({
        email: resetEmail.trim() || undefined,
        brigadeId,
        username: username.trim() || undefined,
      });
      setSuccessMsg(
        `Eine E-Mail zum Zurücksetzen des Passworts wurde an ${sentTo} versendet. Bitte prüfen Sie auch Ihren Spam-Ordner.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Passwort-Rücksetzung konnte nicht gesendet werden.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';
  const compactInputClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Column: Structured Login / Registration / Password Reset */}
      <div className="lg:col-span-5 xl:col-span-5 flex flex-col justify-between bg-[#0b1224] border-r border-slate-800/90 px-6 py-8 sm:px-10 sm:py-10">
        <div>
          {/* Brand Wordmark */}
          <div className="flex items-center gap-3.5 mb-8">
            <img
              src="/assets/aistudio/image_ee9bb865-Photoroom_4ee64540.png"
              alt="Wappen Amt Warnow-West"
              className="w-11 h-12 object-contain shrink-0 drop-shadow"
            />
            <div>
              <div className="text-lg font-bold tracking-tight text-white">
                {APP_BRAND_NAME}
              </div>
              <div className="text-xs text-slate-400">
                Landkreis Rostock · 7 Ortsfeuerwehren im Verbund
              </div>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#050914] border border-slate-800 rounded-lg mb-7 max-w-md">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Anmelden
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Neu anlegen
            </button>
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'reset'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Passwort-Reset
            </button>
          </div>

          <div className="max-w-md">
            {(errorMsg || authError) && (
              <div className="mb-5 p-3.5 rounded-lg border border-red-500/40 bg-red-950/40 text-xs text-red-200 flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg || authError}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-5 p-3.5 rounded-lg border border-blue-500/40 bg-blue-950/40 text-xs text-sky-100 flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="mb-2">
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Zugang Einsatzführung
                  </h1>
                  <p className="text-xs text-slate-400 mt-1">
                    Melden Sie sich mit Ihrer Feuerwehr, Ihrem Benutzernamen und Ihrem Passwort an.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Feuerwehr
                  </label>
                  <select
                    value={brigadeId}
                    onChange={(e) => setBrigadeId(e.target.value as BrigadeId)}
                    className={inputClass}
                  >
                    {BRIGADES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Benutzername oder E-Mail-Adresse
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="z. B. martin.behrens oder Ihre E-Mail"
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      Passwort
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300"
                    >
                      Passwort vergessen?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  {submitting ? 'Anmeldung läuft...' : 'Anmelden'}
                </button>

                {(!bootstrapped || !martinClaimed) && (
                  <div className="p-3.5 rounded-lg border border-blue-500/35 bg-blue-950/35 text-xs text-slate-200 leading-relaxed">
                    <span className="font-semibold text-sky-400">Administrator-Hinweis:</span>{' '}
                    {DESIGNATED_ADMIN_NAME} (FF Stäbelow) ist als Administrator hinterlegt.{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="underline font-semibold text-sky-300 hover:text-white"
                    >
                      Konto unter „Neu anlegen“ einrichten
                    </button>
                    .
                  </div>
                )}
              </form>
            )}

            {/* REGISTRATION FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="mb-1">
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Konto registrieren
                  </h1>
                  <p className="text-xs text-slate-400 mt-1">
                    {!bootstrapped || (!martinClaimed && isMartinInput)
                      ? `Administrator-Zuordnung: ${DESIGNATED_ADMIN_NAME} wird als Administrator der Feuerwehr Stäbelow angelegt.`
                      : 'Legen Sie ein neues Einsatzkonto für Ihre Ortsfeuerwehr im Amt Warnow-West an.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Vor- und Nachname
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Martin Behrens"
                      className={compactInputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Benutzername
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={40}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="martin.behrens"
                      className={`${compactInputClass} font-mono-tabular`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Feuerwehr
                    </label>
                    <select
                      value={isMartinInput ? DESIGNATED_ADMIN_BRIGADE_ID : brigadeId}
                      disabled={isMartinInput}
                      onChange={(e) => setBrigadeId(e.target.value as BrigadeId)}
                      className={`${compactInputClass} disabled:opacity-75`}
                    >
                      {LOCAL_BRIGADES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Dienstgrad / Funktion
                    </label>
                    <select
                      value={rank}
                      onChange={(e) => setRank(e.target.value)}
                      className={compactInputClass}
                    >
                      {FIRE_RANKS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    E-Mail-Adresse (für Passwort-Rücksetzung)
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@feuerwehr-warnow-west.de"
                    className={compactInputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Passwort (min. 6 Zeichen)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={compactInputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Passwort bestätigen
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className={compactInputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Dienstliche Rufnummer (optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0171 ..."
                    className={compactInputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Konto wird angelegt...' : 'Konto erstellen & anmelden'}
                </button>
              </form>
            )}

            {/* PASSWORD RESET FORM */}
            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div className="mb-1">
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Passwort zurücksetzen
                  </h1>
                  <p className="text-xs text-slate-400 mt-1">
                    Geben Sie Ihre hinterlegte E-Mail-Adresse ein oder wählen Sie Feuerwehr und
                    Benutzernamen. Wir senden Ihnen einen Link zum Zurücksetzen.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Hinterlegte E-Mail-Adresse
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@feuerwehr-warnow-west.de"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="text-center text-xs text-slate-500 py-1">
                  oder alternativ über Feuerwehr & Benutzername
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Feuerwehr
                    </label>
                    <select
                      value={brigadeId}
                      onChange={(e) => setBrigadeId(e.target.value as BrigadeId)}
                      className={compactInputClass}
                    >
                      {BRIGADES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Benutzername
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="z. B. martin.behrens"
                      className={compactInputClass}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Wird gesendet...' : 'Link zur Passwort-Rücksetzung senden'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="pt-8 text-xs text-slate-500 flex items-center justify-between gap-4 border-t border-slate-800/80 mt-8">
          <span>Amt Warnow-West · Schulweg 1a, 18198 Kritzmow</span>
          <span>Landkreis Rostock</span>
        </div>
      </div>

      {/* Right Column: Live Weather Kritzmow + Traffic Amt Warnow-West + Brigades Overview */}
      <div className="lg:col-span-7 xl:col-span-7 bg-[#050914] text-slate-100 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
        <div className="space-y-7 max-w-3xl">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <img
              src="/assets/aistudio/image_ee9bb865-Photoroom_4ee64540.png"
              alt="Wappen Amt Warnow-West"
              className="w-20 h-24 sm:w-24 sm:h-28 object-contain shrink-0 drop-shadow-lg"
            />
            <div className="space-y-2.5 min-w-0">
              <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-400">
                <span>{APP_BRAND_NAME}</span>
                <span aria-hidden="true">·</span>
                <span>Landkreis Rostock</span>
                <span aria-hidden="true">·</span>
                <span>Mecklenburg-Vorpommern</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                Autark in jeder Gemeinde. Gemeinsam im Amtsverbund.
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Zentrale Einsatzführung für alle sieben Ortsfeuerwehren: Lagekarte mit Taktischen
                Zeichen per Drag & Drop (DV 102) und Mehrfarb-Zeichenstift, gekoppelte
                Einsatzberichte-Notizen, Fahrzeugstatus (FMS) sowie stündlich aktualisierte Wetter-
                und Verkehrsdaten.
              </p>
            </div>
          </div>

          {/* Live Central Weather (Kritzmow) & Traffic Alerts (Amt Warnow-West) */}
          <RegionalStatusPanel variant="login" />

          {/* 7 Ortsfeuerwehren Grid */}
          <div>
            <div className="text-xs font-semibold text-slate-400 mb-3">
              Ortsfeuerwehren & BOS-Funkrufnamen
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-slate-800/90 border border-slate-800 rounded-xl overflow-hidden">
              {LOCAL_BRIGADES.map((b) => (
                <div
                  key={b.id}
                  className="bg-[#0b1224] px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-semibold text-white truncate">
                    {b.name}
                    {b.id === DESIGNATED_ADMIN_BRIGADE_ID && (
                      <span className="ml-1.5 text-[11px] font-normal text-sky-400">
                        · Admin: {DESIGNATED_ADMIN_NAME}
                      </span>
                    )}
                  </span>
                  <span className="text-xs font-mono-tabular text-sky-400 shrink-0">
                    {b.radioPrefix}
                  </span>
                </div>
              ))}
              <div className="bg-[#0b1224] px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-blue-400 truncate">
                  Verbund Amt Warnow-West
                </span>
                <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                  7 Gemeinden · LRO
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>{APP_BRAND_NAME} · Hohe Lesbarkeit im Einsatzbetrieb</span>
          <span className="font-mono-tabular text-slate-400">DV 102 · FMS 1–6</span>
        </div>
      </div>
    </div>
  );
};
