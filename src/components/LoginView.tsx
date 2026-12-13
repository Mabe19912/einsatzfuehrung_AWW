import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Building2,
  Car,
  CheckCircle2,
  Droplets,
  FileDown,
  Flame,
  GitBranch,
  Handshake,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Map as MapIcon,
  MessageSquare,
  Shield,
  Truck,
  UserPlus,
} from 'lucide-react';
import {
  APP_BRAND_NAME,
  DESIGNATED_ADMIN_BRIGADE_ID,
  FIRE_RANKS,
  LOCAL_BRIGADES,
  isDesignatedMartinBehrens,
} from '../data/warnowWest';
import { DEFAULT_TENANT_ID, TENANT_TYPE_LABELS, getDefaultTenant } from '../data/tenants';
import {
  isSystemBootstrapped,
  listPublicActiveTenants,
  loginWithUsernameAndPassword,
  registerWithUsernameAndPassword,
  requestPasswordReset,
} from '../lib/firestoreService';
import { BrigadeId, TenantConfig, UserProfile } from '../types';

type AuthMode = 'login' | 'register' | 'reset';

interface LoginViewProps {
  authError: string | null;
  onRegisteredProfile: (profile: UserProfile) => void;
}

const COMMAND_CENTER_IMG = '/src/assets/images/einsatzfuehrung_command_center_1797159672353.jpg';

export const LoginView: React.FC<LoginViewProps> = ({
  authError,
  onRegisteredProfile,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [bootstrapped, setBootstrapped] = useState<boolean>(true);

  // Publicly released Ämter / Kommunen
  const [publicTenants, setPublicTenants] = useState<TenantConfig[]>([getDefaultTenant()]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>(DEFAULT_TENANT_ID);

  // Login / Register state
  const [brigadeId, setBrigadeId] = useState<BrigadeId>('kritzmow');
  const [departmentName, setDepartmentName] = useState('');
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void (async () => {
      const [done, released] = await Promise.all([
        isSystemBootstrapped(),
        listPublicActiveTenants(),
      ]);
      setBootstrapped(done);
      setPublicTenants(released);

      // Respect optional ?amt=<tenantId> direct link if that tenant is publicly released
      const params = new URLSearchParams(window.location.search);
      const requestedAmt = params.get('amt');
      if (requestedAmt && released.some((t) => t.id === requestedAmt)) {
        setSelectedTenantId(requestedAmt);
      } else if (released.length > 0 && !released.some((t) => t.id === selectedTenantId)) {
        setSelectedTenantId(released[0].id);
      }
    })();
  }, []);

  const selectedTenant = useMemo(
    () => publicTenants.find((t) => t.id === selectedTenantId) || publicTenants[0] || getDefaultTenant(),
    [publicTenants, selectedTenantId]
  );

  const isWarnowWestSelected = selectedTenant.id === DEFAULT_TENANT_ID;
  const isMartinInput = isWarnowWestSelected && isDesignatedMartinBehrens(displayName, username);

  useEffect(() => {
    if (!isWarnowWestSelected) {
      setDepartmentName(selectedTenant.municipalities[0] || '');
    } else if (mode === 'register' && isMartinInput && brigadeId !== DESIGNATED_ADMIN_BRIGADE_ID) {
      setBrigadeId(DESIGNATED_ADMIN_BRIGADE_ID);
    } else if (mode === 'register' && brigadeId === 'amt') {
      setBrigadeId('kritzmow');
    }
  }, [mode, isMartinInput, brigadeId, isWarnowWestSelected, selectedTenant.id, selectedTenant.municipalities]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const focusLoginPanel = () => {
    switchMode('login');
    const el = document.getElementById('anmeldung');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => usernameInputRef.current?.focus(), 250);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await loginWithUsernameAndPassword('amt', username, password, selectedTenant.id);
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
        brigadeId: isWarnowWestSelected
          ? isMartinInput
            ? DESIGNATED_ADMIN_BRIGADE_ID
            : brigadeId
          : 'amt',
        tenantId: selectedTenant.id,
        departmentName: isWarnowWestSelected ? undefined : departmentName.trim() || undefined,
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
        brigadeId: 'amt',
        tenantId: selectedTenant.id,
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
    'w-full px-3.5 py-2.5 text-sm border border-slate-700/90 rounded-lg bg-[#050914] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors';
  const compactInputClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#050914] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors';

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100 flex flex-col">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#050914]/95 backdrop-blur-sm border-b border-slate-800/80">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#start"
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {APP_BRAND_NAME}
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Hauptnavigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            <a
              href="#module"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Module
            </a>
            <a
              href="#funktionsweise"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Funktionsweise
            </a>
            <a
              href="#bereiche"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Freigegebene Bereiche
            </a>
            <a
              href="#anmeldung"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Anmeldung
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={focusLoginPanel}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Anmelden
            </button>
          </div>
        </div>
      </header>

      <main id="start" className="flex-1">
        {/* HERO + DIRECT LOGIN SPLIT */}
        <section className="border-b border-slate-800/80">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-10 lg:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left 7 Columns: Dominant Editorial Proposition */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-8 py-2">
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-sky-400">
                    <span>FwDV 100 &amp; DV 102</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>Echtzeit-Kommunikation</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>Analog-Rückfall (PDF &amp; Druck)</span>
                  </div>

                  <h1
                    className="font-bold tracking-tight text-white leading-[1.08] max-w-2xl"
                    style={{
                      fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                      textWrap: 'balance',
                    }}
                  >
                    Digitale Einsatzführung. Klar im Bild, sicher im Rückfall.
                  </h1>

                  <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                    <strong className="text-white font-semibold">{APP_BRAND_NAME}</strong> bildet
                    den vollständigen Führungsvorgang nach FwDV 100, die digitale Lagekarte nach
                    DV 102 (Karte, Satellit &amp; Weißes Blatt), schriftliche
                    Just-in-Time-Kommunikation für alle Kräfte, Fahrzeugbindung mit eigenen
                    Grafiken sowie den 1-Klick-Export als PDF-Lagekarte oder Ausdruck für
                    Magnettafel und Folie in einer Plattform ab.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={focusLoginPanel}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <LogIn className="w-4 h-4" />
                      Einsatzportal öffnen
                    </button>
                    <a
                      href="#module"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                    >
                      Was wir abbilden
                      <ArrowDown className="w-4 h-4 text-sky-400" />
                    </a>
                  </div>
                </div>

                {/* Neutral Multi-Amt Architecture Highlight */}
                <div className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
                    <Shield className="w-6 h-6 text-sky-400" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-medium text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="text-emerald-400 font-semibold">Mandantenfähige Einsatzplattform</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-300">Geschützte Amtsbereiche &amp; Amtshilfe</span>
                    </div>
                    <div className="text-base font-semibold text-white">
                      Jedes Amt arbeitet geschützt für sich — bei Nachbarschaftshilfe gemeinsam.
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-xl">
                      Laufende Einsätze, Hydrantenkarten, Ansprechpartner, Chat und Anwesenheit
                      beziehen sich automatisch auf das angemeldete Amt. Erst wenn Einheiten eines
                      anderen Amtes dazukommen, wird die Lage gezielt als Amtshilfe geteilt.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right 5 Columns: Direct Structured Login / Register / Reset Panel */}
              <div
                id="anmeldung"
                className="lg:col-span-5 bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 sm:p-8 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-white">
                        {mode === 'login'
                          ? 'Zugang Einsatzportal'
                          : mode === 'register'
                            ? 'Konto anlegen'
                            : 'Passwort zurücksetzen'}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Mandantenfähiger Zugang · Geschützter Führungsbereich
                      </p>
                    </div>
                    <div className="w-9 h-9 rounded-lg bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4 text-sky-400" />
                    </div>
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#050914] border border-slate-800 rounded-lg mb-6">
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

                  {/* Amt / Kommune Selector (always shown for clean multi-Amt login) */}
                  <div className="mb-4">
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Amt / Kommune
                    </label>
                    <select
                      value={selectedTenant.id}
                      onChange={(e) => setSelectedTenantId(e.target.value)}
                      className={inputClass}
                    >
                      {publicTenants.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({TENANT_TYPE_LABELS[t.type]})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* LOGIN FORM */}
                  {mode === 'login' && (
                    <form onSubmit={handleLogin} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                          Benutzername oder E-Mail-Adresse
                        </label>
                        <input
                          ref={usernameInputRef}
                          type="text"
                          required
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="z. B. vorname.nachname oder Ihre E-Mail"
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

                      {!bootstrapped && (
                        <div className="p-3.5 rounded-lg border border-blue-500/35 bg-blue-950/35 text-xs text-slate-200 leading-relaxed">
                          <span className="font-semibold text-sky-400">Ersteinrichtung:</span>{' '}
                          Legen Sie das erste Konto unter{' '}
                          <button
                            type="button"
                            onClick={() => switchMode('register')}
                            className="underline font-semibold text-sky-300 hover:text-white"
                          >
                            „Neu anlegen“
                          </button>{' '}
                          an.
                        </div>
                      )}
                    </form>
                  )}

                  {/* REGISTRATION FORM */}
                  {mode === 'register' && (
                    <form onSubmit={handleRegister} className="space-y-3.5">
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
                            placeholder="Max Mustermann"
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
                            placeholder="vorname.nachname"
                            className={`${compactInputClass} font-mono-tabular`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Ortsfeuerwehr / Einheit
                          </label>
                          {isWarnowWestSelected ? (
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
                          ) : (
                            <>
                              <input
                                type="text"
                                required
                                maxLength={80}
                                list="register-department-suggestions"
                                value={departmentName}
                                onChange={(e) => setDepartmentName(e.target.value)}
                                placeholder="z. B. FF Musterstadt"
                                className={compactInputClass}
                              />
                              {selectedTenant.municipalities.length > 0 && (
                                <datalist id="register-department-suggestions">
                                  {selectedTenant.municipalities.map((m) => (
                                    <option key={m} value={`FF ${m}`} />
                                  ))}
                                </datalist>
                              )}
                            </>
                          )}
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
                          placeholder="name@feuerwehr-beispiel.de"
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
                            placeholder="name@feuerwehr-beispiel.de"
                            className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-700/90 rounded-lg bg-[#050914] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>

                      <div className="text-center text-xs text-slate-500 py-0.5">
                        oder alternativ über Ihren Benutzernamen im gewählten Amt
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Benutzername
                        </label>
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="z. B. vorname.nachname"
                          className={compactInputClass}
                        />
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

                <div className="pt-5 mt-6 border-t border-slate-800/80 text-xs text-slate-500 flex items-center justify-between gap-2">
                  <span>Zugang für freigegebene Feuerwehren &amp; Ämter</span>
                  <span className="font-mono-tabular text-slate-400">SSL · Rollenbasiert</span>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Factual Capability Strip below Hero Split */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-amber-400">FwDV 100</div>
                <div className="text-xs text-slate-400 mt-1">
                  Führungskreislauf, Abschnitte (EA/UA), Bereitstellungsräume &amp; Schadenskonten
                </div>
              </div>
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-sky-400">DV 102</div>
                <div className="text-xs text-slate-400 mt-1">
                  60+ Taktische Zeichen, Karte, Satellit &amp; Weißes Blatt
                </div>
              </div>
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-emerald-400">Just-in-Time</div>
                <div className="text-xs text-slate-400 mt-1">
                  Schriftlicher Echtzeit-Chat für alle beteiligten Kräfte
                </div>
              </div>
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-rose-400">PDF &amp; Druck</div>
                <div className="text-xs text-slate-400 mt-1">
                  Analog-Rückfall (A1–H6) für Magnettafel &amp; Klarsichtfolie
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 01. ASYMMETRIC BENTO SHOWCASE: EINSATZMODULE */}
        <section id="module" className="border-b border-slate-800/80">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-14 lg:py-16 space-y-8">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-medium text-sky-400">01. Einsatzmodule</div>
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Werkzeuge für Führungsstelle, ELW und Einsatzleitung vor Ort
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Alle Module greifen direkt ineinander: Ein gesetztes Taktisches Zeichen oder eine
                Freihand-Skizze auf dem Weißen Blatt lässt sich unmittelbar mit einer Einsatznotiz
                und den ausgerückten Fahrzeugen verknüpfen.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Dominant 2-col Media Showcase Card */}
              <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-800/90 bg-[#0b1224] min-h-[340px] flex flex-col justify-end">
                {!heroImgFailed ? (
                  <img
                    src={COMMAND_CENTER_IMG}
                    alt="Moderne digitale Einsatzleitung im Führungsfahrzeug mit Lagekarte"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0f1d3a] via-[#0b1224] to-[#050914]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#050914]/95 via-[#050914]/55 to-transparent" />

                <div className="relative p-6 sm:p-8 space-y-2.5">
                  <div className="text-xs font-medium text-sky-300 flex items-center gap-2">
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>Google Maps · Satellit · Weißes Blatt (Punkte-Muster &amp; Reinweiß)</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Digitale Lagekarte &amp; Taktisches Zeichenbrett
                  </h3>
                  <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                    Ziehen Sie über 60 Taktische Zeichen nach DV 102 sowie Symbolbilder für
                    Gebäude, PKW/LKW, E-Fahrzeuge und Infrastruktur per Drag &amp; Drop auf die
                    Karte — oder wechseln Sie mit einem Klick auf das Weiße Blatt für schnelle
                    Einsatzskizzen.
                  </p>
                </div>
              </div>

              {/* Right Stacked Capability Modules */}
              <div className="lg:col-span-5 grid grid-cols-1 gap-5">
                <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
                    <GitBranch className="w-4 h-4" />
                    <span>Konformität nach FwDV 100</span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Führungsvorgang, Abschnitte &amp; 5-Punkte-Befehle
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Bilden Sie Lagefeststellung (4A-1C-4E), Beurteilung, Entschluss, Einsatzabschnitte
                    (EA/UA), Bereitstellungsräume (BR) und Schadenskonten (SK) strukturiert ab und
                    setzen Sie jede Struktur direkt als DV-102-Zeichen auf die Lagekarte.
                  </p>
                </div>

                <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                    <MessageSquare className="w-4 h-4" />
                    <span>Schriftlich &amp; Just-in-Time</span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Echtzeit-Kommunikation für alle Kräfte
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Alle angemeldeten Benutzer tauschen Lagemeldungen, Nachforderungen und
                    Kartenhinweise schriftlich in Echtzeit aus — sortiert nach Führung, Lagekarte,
                    Logistik und Dringend sowie jederzeit als Seitenpanel erreichbar.
                  </p>
                </div>
              </div>

              {/* Bottom Asymmetric Row */}
              <div className="lg:col-span-5 bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-rose-400">
                  <FileDown className="w-4 h-4" />
                  <span>Ausfallsicherheit im Einsatz</span>
                </div>
                <h3 className="text-base font-bold text-white">
                  Analog-Rückfall: PDF-Lagekarte &amp; Direktdruck
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Mit einem Klick erzeugen Führungskräfte ein kontrastreiches A4-Querformat-PDF
                  oder einen Sofortausdruck mit Suchraster A1–H6, Zeichen-Index, gebundenen
                  Fahrzeugen und FwDV-100-Gliederung für Magnettafel und Klarsichtfolie.
                </p>
              </div>

              <div
                id="funktionsweise"
                className="lg:col-span-7 bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                  <Flame className="w-4 h-4" />
                  <span>Einsatzunterstützung vor Ort</span>
                </div>
                <h3 className="text-base font-bold text-white">
                  Fahrzeuge, Hydrantenkarte, BAM-Gefahrgut &amp; Rettungskarten
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Integrierte Einsatznotizen, Fahrzeugverwaltung mit eigenen Fahrzeuggrafiken und
                  Bindungshinweis, OpenFireMap-Hydrantenkarte, BAM-Gefahrgutdatenbank (UN/ADR)
                  sowie PKW- und E-Auto-Rettungskarten (ISO 17840) — alles ohne Systemwechsel.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 02. MANDANTENFÄHIGKEIT & FREIGEGEBENE BEREICHE */}
        <section id="bereiche" className="border-b border-slate-800/80">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-14 lg:py-16 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-medium text-sky-400">
                  02. Mandantenfähige Plattform &amp; Freigegebene Bereiche
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Eigenständige Ämter, nahtlose Zusammenarbeit bei Amtshilfe
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Jede Kommune und jedes Amt erhält einen eigenen geschützten Einsatzbereich mit
                  passender Hydrantenkarte, regionaler Lage und getrennter Einsatzverwaltung.
                </p>
              </div>
              <div className="text-xs font-mono-tabular text-slate-400 whitespace-nowrap">
                {publicTenants.length}{' '}
                {publicTenants.length === 1 ? 'freigegebener Bereich' : 'freigegebene Bereiche'}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Publicly Released Tenants List */}
              <div className="lg:col-span-5 space-y-4">
                {publicTenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-11 h-11 rounded-lg bg-[#050914] border border-slate-800 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5 text-sky-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-slate-400 flex items-center gap-2">
                          <span>{TENANT_TYPE_LABELS[tenant.type]}</span>
                          <span aria-hidden="true">·</span>
                          <span>Sitz {tenant.seat}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-400 font-semibold">Freigegeben</span>
                        </div>
                        <h3 className="text-lg font-bold text-white mt-0.5">{tenant.name}</h3>
                        {tenant.address && (
                          <div className="text-xs text-slate-400 mt-0.5">{tenant.address}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <span className="text-xs text-slate-400">
                        FwDV 100 · Lagekarte · Hydranten · Echtzeit-Chat
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenantId(tenant.id);
                          focusLoginPanel();
                        }}
                        className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
                      >
                        Anmelden
                      </button>
                    </div>
                  </div>
                ))}

                <div className="bg-[#080e1d] border border-slate-800/80 rounded-xl p-5 space-y-1.5">
                  <div className="text-xs font-semibold text-white">
                    Ihr Amt oder Ihre Gemeinde anbinden?
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Weitere Ämter, Städte und Gemeinden werden direkt über die
                    Plattform-Administration eingerichtet und auf Wunsch einzeln freigeschaltet —
                    unabhängig und eigenständig für jede Kommune.
                  </p>
                </div>
              </div>

              {/* Neutral Multi-Amt Architecture & Platform Highlights */}
              <div className="lg:col-span-7 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                      <Lock className="w-4 h-4" />
                      <span>Geschützte Amtsbereiche</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      Laufende Einsätze bleiben intern
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Einsätze in Bearbeitung, Lagekarten, FwDV-100-Befehle, Chat und
                      Ansprechpartner sind strikt auf das jeweils angemeldete Amt begrenzt.
                    </p>
                  </div>

                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                      <Handshake className="w-4 h-4" />
                      <span>Gezielte Amtshilfe</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      Freigabe bei Nachbarschaftshilfe
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Rücken Einheiten eines anderen Amtes nach, wird der Einsatz automatisch oder
                      per Auswahl für die beteiligten Ämter freigeschaltet.
                    </p>
                  </div>

                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                      <Droplets className="w-4 h-4" />
                      <span>Dynamische Gebietsdaten</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      Hydranten, Wetter &amp; Karte je Amt
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      OpenFireMap-Hydrantenkarten, Einsatzkarte, Wetterdaten und Verkehrshinweise
                      richten sich nach Anmeldung automatisch auf das eigene Einsatzgebiet aus.
                    </p>
                  </div>

                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
                      <FileDown className="w-4 h-4" />
                      <span>Analog-Rückfall jederzeit</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      PDF-Lagekarte &amp; Direktdruck
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Bei Technik- oder Stromausfall stehen A4-Lagekarten mit Suchraster A1–H6,
                      Zeichen-Index und Kräfteübersicht sofort zum Druck bereit.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Truck className="w-3.5 h-3.5 text-sky-400" />
                      <span>Fahrzeuge &amp; Grafiken</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Eigene Fahrzeugbilder erscheinen direkt auf der Lagekarte statt
                      Standardsymbolen.
                    </p>
                  </div>
                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Car className="w-3.5 h-3.5 text-sky-400" />
                      <span>VU-Rettungskarten</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Direktzugriff auf Hersteller-Rettungskarten inklusive Hochvolt- und
                      Airbag-Hinweisen.
                    </p>
                  </div>
                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Shield className="w-3.5 h-3.5 text-sky-400" />
                      <span>Klare Rollen</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Rollenbasierter Zugang für Führungskräfte, Abschnittsleitung und Einsatzkräfte.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#050914] py-8">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-300">{APP_BRAND_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Digitale Einsatzführung für Ämter und Kommunen</span>
          </div>
          <div className="font-mono-tabular text-slate-400">
            FwDV 100 · DV 102 · Echtzeit-Chat · PDF-Rückfall · BAM DGG · OpenFireMap
          </div>
        </div>
      </footer>
    </div>
  );
};
