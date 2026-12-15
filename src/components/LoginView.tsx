import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogIn,
  Mail,
  Shield,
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

const PORTAL_PILLARS: { index: string; title: string; detail: string }[] = [
  {
    index: '01',
    title: 'Lagekarte & Taktische Zeichen',
    detail: 'Karte, Satellit und Weißes Blatt mit DV-102-Zeichen für eine klare Übersicht im Einsatz.',
  },
  {
    index: '02',
    title: 'Einsatznotizen & Führung (FwDV 100)',
    detail: 'Einsätze strukturiert dokumentieren, Abschnitte bilden und Befehle nachvollziehbar festhalten.',
  },
  {
    index: '03',
    title: 'Karten & Nachschlagewerke',
    detail: 'Hydranten, Fahrzeuge, Gefahrgutdatenbank und Rettungskarten direkt ohne Systemwechsel.',
  },
  {
    index: '04',
    title: 'Getrennte Amtsbereiche & Amtshilfe',
    detail: 'Jede Kommune arbeitet geschützt für sich — bei gemeinsamer Hilfe gezielt vernetzt und druckfähig.',
  },
];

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

  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void (async () => {
      const [done, released] = await Promise.all([
        isSystemBootstrapped(),
        listPublicActiveTenants(),
      ]);
      setBootstrapped(done);
      setPublicTenants(released);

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
    if (next === 'login') {
      window.setTimeout(() => usernameInputRef.current?.focus(), 60);
    }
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
    'w-full px-3.5 py-2.5 text-sm border border-slate-700/80 rounded-lg bg-[#060b16] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40 transition-colors';
  const compactInputClass =
    'w-full px-3 py-2 text-sm border border-slate-700/80 rounded-lg bg-[#060b16] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40 transition-colors';

  const modeTitle =
    mode === 'login'
      ? 'Anmelden'
      : mode === 'register'
        ? 'Neues Konto anlegen'
        : 'Passwort zurücksetzen';

  const modeDescription =
    mode === 'login'
      ? 'Wählen Sie Ihren Bereich und melden Sie sich mit Ihren Zugangsdaten an.'
      : mode === 'register'
        ? 'Erstellen Sie Ihren persönlichen Zugang für Ihr Amt oder Ihre Kommune.'
        : 'Geben Sie Ihre hinterlegte E-Mail-Adresse oder Ihren Benutzernamen an.';

  return (
    <div className="min-h-screen bg-[#060a13] text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Calm, Universal Institutional Overview */}
      <aside className="lg:col-span-6 bg-[#080e1c] border-b lg:border-b-0 lg:border-r border-slate-800/80 px-6 sm:px-12 xl:px-16 py-10 lg:py-14 flex flex-col justify-between gap-10">
        {/* Clean Brand Lockup */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Shield className="w-4.5 h-4.5" />
          </div>
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
            {APP_BRAND_NAME}
          </span>
        </div>

        {/* Core Universal Value Statement + Numbered Index */}
        <div className="max-w-lg space-y-8 my-auto">
          <div className="space-y-3.5">
            <h1
              className="font-bold tracking-tight text-white leading-[1.12]"
              style={{
                fontSize: 'clamp(1.85rem, 3vw, 2.65rem)',
                textWrap: 'balance',
              }}
            >
              Digitale Einsatzführung. Schlicht, strukturiert und zuverlässig.
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Das gemeinsame Einsatzportal für Feuerwehren, Ämter und Kommunen. Alle wichtigen
              Werkzeuge für Lageübersicht, Dokumentation und Abstimmung an einem Ort.
            </p>
          </div>

          <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
            {PORTAL_PILLARS.map((pillar) => (
              <div key={pillar.index} className="py-4 flex items-start gap-4">
                <span className="font-mono-tabular text-xs font-semibold text-sky-400 pt-0.5 shrink-0">
                  {pillar.index}
                </span>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-semibold text-slate-100">{pillar.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{pillar.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quiet Institutional Footer */}
        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-slate-400 font-medium">{APP_BRAND_NAME}</span>
          <span aria-hidden="true">·</span>
          <span>Geschützter Führungsbereich</span>
          <span aria-hidden="true">·</span>
          <span>Rollenbasierter Zugang</span>
        </div>
      </aside>

      {/* Right Column: Focused, Clean Authentication Panel */}
      <main className="lg:col-span-6 flex items-center justify-center px-5 sm:px-10 py-8 lg:py-12">
        <div className="w-full max-w-[520px] flex flex-col items-center space-y-5">
          {/* Facing Vehicles Banner with Authentic Blaulicht, Drehspiegelleuchten & Frontblitzer */}
          <div className="w-full px-1 pt-1">
            <div className="flex items-end justify-between gap-2 sm:gap-3">
              {/* Left: Löschfahrzeug (facing right) — Front & Rear Drehspiegelleuchten + sehr langsame Frontblitzer */}
              <div className="relative w-[138px] sm:w-[168px] aspect-[16/9] shrink-0 select-none -scale-x-100">
                <img
                  src="/assets/aistudio/image_ef00eabf-Photoroom_ce26bd76.png"
                  alt="Löschfahrzeug"
                  className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                  draggable={false}
                />

                {/* Rear Drehspiegelleuchte (cap + rotating halogen sweep) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[4.2%] h-[5.2%] rounded-t-[3px] bg-blue-500/90 border border-sky-300/60 shadow-[0_0_6px_rgba(37,99,235,0.85)]"
                  style={{ left: '91.6%', top: '20.5%', transform: 'translate(-50%, -50%)' }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-11 h-11 rounded-full mix-blend-screen beacon-drehspiegel-rear"
                  style={{
                    left: '91.6%',
                    top: '20.2%',
                    background:
                      'radial-gradient(circle, rgba(224,242,254,0.95) 0%, rgba(56,189,248,0.85) 22%, rgba(37,99,235,0.45) 52%, rgba(37,99,235,0) 76%)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-14 h-3 rounded-full mix-blend-screen beacon-drehspiegel-beam-rear"
                  style={{
                    left: '91.6%',
                    top: '20.2%',
                    background:
                      'radial-gradient(ellipse at center, rgba(186,230,253,0.9) 0%, rgba(37,99,235,0.35) 55%, rgba(37,99,235,0) 80%)',
                  }}
                />

                {/* Front Drehspiegelleuchte (cab roof blue dome) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-12 h-12 rounded-full mix-blend-screen beacon-drehspiegel-front"
                  style={{
                    left: '14.8%',
                    top: '25.5%',
                    background:
                      'radial-gradient(circle, rgba(224,242,254,0.98) 0%, rgba(56,189,248,0.88) 22%, rgba(37,99,235,0.5) 52%, rgba(37,99,235,0) 76%)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-16 h-3.5 rounded-full mix-blend-screen beacon-drehspiegel-beam-front"
                  style={{
                    left: '14.8%',
                    top: '25.5%',
                    background:
                      'radial-gradient(ellipse at center, rgba(186,230,253,0.95) 0%, rgba(37,99,235,0.38) 55%, rgba(37,99,235,0) 80%)',
                  }}
                />

                {/* Sehr langsame Frontblitzer (front grille/bumper) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-7 h-7 rounded-full mix-blend-screen beacon-slow-frontblitzer"
                  style={{
                    left: '6.6%',
                    top: '60.5%',
                    background:
                      'radial-gradient(circle, rgba(240,249,255,1) 0%, rgba(56,189,248,0.92) 24%, rgba(37,99,235,0.45) 55%, rgba(37,99,235,0) 78%)',
                  }}
                />
              </div>

              {/* Center Motto — proportionate & understated */}
              <div className="flex-1 min-w-0 pb-3 sm:pb-4 text-center">
                <p className="text-[11px] sm:text-[13px] font-semibold tracking-tight text-slate-100 leading-snug">
                  Gemeinsam
                  <span className="block text-sky-300 font-medium">
                    wenn es darauf ankommt!
                  </span>
                </p>
              </div>

              {/* Right: MTW / ELW Sprinter (facing left) — Modern LED Blaulicht + LED Frontblitzer */}
              <div className="relative w-[134px] sm:w-[164px] aspect-[16/9] shrink-0 select-none">
                <img
                  src="/assets/aistudio/image_76f91186-Photoroom_9109c674.png"
                  alt="Einsatzleit- / Mannschaftstransportfahrzeug"
                  className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                  draggable={false}
                />

                {/* Front Roof LED Blaulicht */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-12 h-12 rounded-full mix-blend-screen beacon-led"
                  style={{
                    left: '43.9%',
                    top: '20.3%',
                    background:
                      'radial-gradient(circle, rgba(240,249,255,1) 0%, rgba(56,189,248,0.95) 20%, rgba(37,99,235,0.55) 48%, rgba(37,99,235,0) 74%)',
                  }}
                />

                {/* Rear Roof LED Blaulicht */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-11 h-11 rounded-full mix-blend-screen beacon-led-rear"
                  style={{
                    left: '88.3%',
                    top: '20.6%',
                    background:
                      'radial-gradient(circle, rgba(240,249,255,1) 0%, rgba(56,189,248,0.92) 20%, rgba(37,99,235,0.52) 48%, rgba(37,99,235,0) 74%)',
                  }}
                />

                {/* Front Grille LED Frontblitzer */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-8 h-8 rounded-full mix-blend-screen beacon-led-frontblitzer"
                  style={{
                    left: '5.8%',
                    top: '64.2%',
                    background:
                      'radial-gradient(circle, rgba(240,249,255,1) 0%, rgba(56,189,248,0.95) 22%, rgba(37,99,235,0.5) 52%, rgba(37,99,235,0) 76%)',
                  }}
                />
              </div>
            </div>

            {/* Subtle grounded horizon line underneath the wheels */}
            <div className="-mt-1.5 h-px w-full bg-gradient-to-r from-transparent via-blue-500/35 to-transparent" />
          </div>

          <div className="w-full max-w-[440px] space-y-5">
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight text-white">{modeTitle}</h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {modeDescription}
              </p>
            </div>

            {/* Clean Segmented Mode Switcher */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#060b16] border border-slate-800/90 rounded-lg">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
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
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Registrieren
              </button>
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'reset'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Passwort
              </button>
            </div>

            {(errorMsg || authError) && (
              <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-950/35 text-xs text-red-200 flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg || authError}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-lg border border-blue-500/40 bg-blue-950/35 text-xs text-sky-100 flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Universal Tenant / Area Selector */}
            <div>
              <label
                htmlFor="login-tenant-select"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Amt / Kommune
              </label>
              <select
                id="login-tenant-select"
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
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Benutzername oder E-Mail
                  </label>
                  <input
                    id="login-username"
                    ref={usernameInputRef}
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="vorname.nachname"
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Passwort
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
                    >
                      Passwort vergessen?
                    </button>
                  </div>
                  <input
                    id="login-password"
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
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap mt-2"
                >
                  <LogIn className="w-4 h-4" />
                  {submitting ? 'Anmeldung läuft...' : 'Anmelden'}
                </button>

                {!bootstrapped && (
                  <div className="p-3.5 rounded-lg border border-blue-500/35 bg-blue-950/30 text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-sky-400">Ersteinrichtung:</span> Legen Sie
                    das erste Konto unter{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="underline font-semibold text-sky-300 hover:text-white"
                    >
                      Registrieren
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
                    <label className="block text-xs font-medium text-slate-300 mb-1">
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
                    <label className="block text-xs font-medium text-slate-300 mb-1">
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
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Feuerwehr / Einheit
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
                    <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    E-Mail-Adresse
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@beispiel.de"
                    className={compactInputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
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
                    <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Rufnummer (optional)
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
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Konto wird angelegt...' : 'Konto anlegen'}
                </button>
              </form>
            )}

            {/* PASSWORD RESET FORM */}
            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Hinterlegte E-Mail-Adresse
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@beispiel.de"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-700/80 rounded-lg bg-[#060b16] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                    />
                  </div>
                </div>

                <div className="text-center text-xs text-slate-500">
                  oder über Ihren Benutzernamen im gewählten Bereich
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Benutzername
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="vorname.nachname"
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Wird gesendet...' : 'Rücksetz-Link anfordern'}
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-xs text-slate-500">
            Zugang ausschließlich für autorisierte Kräfte freigegebener Ämter und Kommunen.
          </p>
          </div>
        </div>
      </main>
    </div>
  );
};
