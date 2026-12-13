import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Building2,
  Car,
  CheckCircle2,
  Droplets,
  FileText,
  Flame,
  KeyRound,
  LogIn,
  Mail,
  Map as MapIcon,
  Shield,
  Truck,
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
import { DEFAULT_TENANT_ID, TENANT_TYPE_LABELS, getDefaultTenant } from '../data/tenants';
import {
  isMartinBehrensAdminClaimed,
  isSystemBootstrapped,
  listPublicActiveTenants,
  loginWithUsernameAndPassword,
  registerWithUsernameAndPassword,
  requestPasswordReset,
} from '../lib/firestoreService';
import { BrigadeId, TenantConfig, UserProfile } from '../types';
import { RegionalStatusPanel } from './RegionalStatusPanel';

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
  const [martinClaimed, setMartinClaimed] = useState<boolean>(true);

  // Publicly released Ämter / Kommunen (initially only Amt Warnow-West)
  const [publicTenants, setPublicTenants] = useState<TenantConfig[]>([getDefaultTenant()]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>(DEFAULT_TENANT_ID);

  // Login / Register state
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void (async () => {
      const [done, claimed, released] = await Promise.all([
        isSystemBootstrapped(),
        isMartinBehrensAdminClaimed(),
        listPublicActiveTenants(),
      ]);
      setBootstrapped(done);
      setMartinClaimed(claimed);
      setPublicTenants(released);

      // Respect optional ?amt=<tenantId> direct link if that tenant is publicly released
      const params = new URLSearchParams(window.location.search);
      const requestedAmt = params.get('amt');
      if (requestedAmt && released.some((t) => t.id === requestedAmt)) {
        setSelectedTenantId(requestedAmt);
      }

      if (!done) {
        setBrigadeId(DESIGNATED_ADMIN_BRIGADE_ID);
        setDisplayName(DESIGNATED_ADMIN_NAME);
        setUsername('martin.behrens');
        setRank('Brandmeister / -in');
      }
    })();
  }, []);

  const selectedTenant = useMemo(
    () => publicTenants.find((t) => t.id === selectedTenantId) || publicTenants[0] || getDefaultTenant(),
    [publicTenants, selectedTenantId]
  );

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
                    <span>Digitale Einsatzleitung</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>DV 102 &amp; Weißes Blatt</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>Für Feuerwehren, Ämter &amp; Kommunen</span>
                  </div>

                  <h1
                    className="font-bold tracking-tight text-white leading-[1.08] max-w-2xl"
                    style={{
                      fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                      textWrap: 'balance',
                    }}
                  >
                    Klare Lage. Schnelle Entscheidungen im Einsatz.
                  </h1>

                  <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                    <strong className="text-white font-semibold">{APP_BRAND_NAME}</strong> bündelt
                    digitale Lagekarten, Taktische Zeichen, Einsatzberichte-Notizen,
                    Fahrzeugverwaltung mit Live-Einsatzbindung, BAM-Gefahrgutdaten,
                    OpenFireMap-Hydrantenkarten und Fahrzeug-Rettungskarten in einer schnellen,
                    mandantenfähigen Führungsplattform — sofort nutzbar im ELW, im Gerätehaus oder
                    mobil an der Einsatzstelle.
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
                      Einsatzmodule ansehen
                      <ArrowDown className="w-4 h-4 text-sky-400" />
                    </a>
                  </div>
                </div>

                {/* Active Pilot Highlight (Amt Warnow-West with Crest) */}
                <div className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center gap-5">
                  <img
                    src="/assets/aistudio/image_ee9bb865-Photoroom_4ee64540.png"
                    alt="Wappen Amt Warnow-West"
                    referrerPolicy="no-referrer"
                    className="w-16 h-20 object-contain shrink-0 drop-shadow-md"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-medium text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="text-emerald-400 font-semibold">Aktiver Pilotbetrieb</span>
                      <span aria-hidden="true">·</span>
                      <span>{publicTenants.length === 1 ? 'Amt Warnow-West' : `${publicTenants.length} freigegebene Bereiche`}</span>
                    </div>
                    <div className="text-base font-semibold text-white">
                      Autark in jeder Ortsfeuerwehr — gemeinsam im Amtsverbund.
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-xl">
                      Jedes freigeschaltete Amt arbeitet im eigenen, klar abgegrenzten
                      Führungsbereich. Weitere Ämter, Städte und Gemeinden werden schrittweise nach
                      individueller Einrichtung freigegeben.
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
                        {selectedTenant.name} · Geschützter Führungsbereich
                      </p>
                    </div>
                    {selectedTenant.crestUrl ? (
                      <img
                        src={selectedTenant.crestUrl}
                        alt={`Wappen ${selectedTenant.name}`}
                        referrerPolicy="no-referrer"
                        className="w-9 h-10 object-contain shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-blue-600/15 border border-blue-500/30 flex items-center justify-center shrink-0">
                        <Shield className="w-4 h-4 text-sky-400" />
                      </div>
                    )}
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

                  {/* Tenant selector appears automatically once additional Ämter are released */}
                  {publicTenants.length > 1 && (
                    <div className="mb-4">
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Freigegebener Bereich (Amt / Kommune)
                      </label>
                      <select
                        value={selectedTenantId}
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
                  )}

                  {/* LOGIN FORM */}
                  {mode === 'login' && (
                    <form onSubmit={handleLogin} className="space-y-4">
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
                          ref={usernameInputRef}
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
                        oder alternativ über Feuerwehr &amp; Benutzername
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

                <div className="pt-5 mt-6 border-t border-slate-800/80 text-xs text-slate-500 flex items-center justify-between gap-2">
                  <span>Zugang für freigegebene Feuerwehren</span>
                  <span className="font-mono-tabular text-slate-400">SSL · Rollenbasiert</span>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Factual Capability Strip below Hero Split */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-white">60+</div>
                <div className="text-xs text-slate-400 mt-1">
                  Taktische Zeichen (DV 102) &amp; Objekt-Symbolbilder
                </div>
              </div>
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-sky-400">BAM DGG</div>
                <div className="text-xs text-slate-400 mt-1">
                  Live-Gefahrgutdatenbank nach UN-Nummer &amp; ADR
                </div>
              </div>
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-white">OpenFireMap</div>
                <div className="text-xs text-slate-400 mt-1">
                  Hydranten- &amp; Löschwasserkarte je Gemeinde
                </div>
              </div>
              <div className="p-5">
                <div className="text-2xl font-bold font-mono-tabular text-sky-400">ISO 17840</div>
                <div className="text-xs text-slate-400 mt-1">
                  Rettungskarten-Datenbank für Verkehrsunfälle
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
                    <span>Google Maps · Satellit · Weißes Blatt (Karo &amp; Reinweiß)</span>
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
                  <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                    <FileText className="w-4 h-4" />
                    <span>Gekoppelte Dokumentation &amp; Fahrzeugbindung</span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Einsatzberichte-Notizen &amp; Fahrzeugbestand
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Erfassen Sie Einsatzstichwort, Kräfte, eingesetzte Fahrzeuge und Maßnahmen
                    direkt gekoppelt an die Lagekarte. Auf der Karte platzierte Fahrzeuge werden in
                    allen Listen automatisch farblich als „Im Einsatz gebunden“ hervorgehoben.
                  </p>
                </div>

                <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                    <Flame className="w-4 h-4" />
                    <span>Sofortwissen an der Einsatzstelle</span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    BAM-Gefahrgutdatenbank &amp; Rettungskarten
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Suchen Sie Gefahrstoffe sekundenschnell nach UN-Nummer, Stoffname oder
                    ADR-Code über die BAM-Datenbank (DGG) und rufen Sie herstellerspezifische
                    Rettungskarten bei Verkehrsunfällen direkt auf.
                  </p>
                </div>
              </div>

              {/* Bottom Asymmetric Row */}
              <div className="lg:col-span-5 bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                  <Droplets className="w-4 h-4" />
                  <span>Löschwasserversorgung</span>
                </div>
                <h3 className="text-base font-bold text-white">Hydranten Karte (OpenFireMap)</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Gemeindebezogene Übersicht aller Unterflur- und Überflurhydranten,
                  Löschwasserzisternen, Saugstellen und Defibrillatoren (AED) mit direkter
                  Koordinaten- und Entfernungsanzeige.
                </p>
              </div>

              <div
                id="funktionsweise"
                className="lg:col-span-7 bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                  <Building2 className="w-4 h-4" />
                  <span>Skalierbare Mandanten-Architektur</span>
                </div>
                <h3 className="text-base font-bold text-white">
                  Autark je Ortswehr, gemeinsam im Amt — bereit für weitere Kommunen
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Jede Feuerwehr entscheidet mit einem Klick zwischen eigenständigem Autark-Modus
                  und gemeinsamem Amtsverbund. Neue Ämter, Städte und Gemeinden werden zentral
                  durch die Plattform-Administration vorbereitet und erst nach individueller
                  Abstimmung gezielt freigeschaltet.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 02. FREIGEGEBENE BEREICHE & AKTUELLE LAGE */}
        <section id="bereiche" className="border-b border-slate-800/80">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-14 lg:py-16 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-medium text-sky-400">
                  02. Freigegebene Bereiche &amp; Regionale Lage
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Aktuell freigeschaltete Einsatzbereiche
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Hier erscheinen ausschließlich produktiv freigegebene Ämter und Kommunen.
                  Weitere Bereiche befinden sich in Vorbereitung und werden individuell
                  freigeschaltet.
                </p>
              </div>
              <div className="text-xs font-mono-tabular text-slate-400 whitespace-nowrap">
                {publicTenants.length}{' '}
                {publicTenants.length === 1 ? 'freigegebener Bereich' : 'freigegebene Bereiche'}
              </div>
            </div>

            {/* Publicly Released Tenants List */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-4">
                {publicTenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-start gap-4">
                      {tenant.crestUrl ? (
                        <img
                          src={tenant.crestUrl}
                          alt={`Wappen ${tenant.name}`}
                          referrerPolicy="no-referrer"
                          className="w-12 h-14 object-contain shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-[#050914] border border-slate-800 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5 text-sky-400" />
                        </div>
                      )}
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

                    {tenant.id === DEFAULT_TENANT_ID ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-slate-800/80 border border-slate-800 rounded-lg overflow-hidden">
                        {LOCAL_BRIGADES.map((b) => (
                          <div
                            key={b.id}
                            className="bg-[#080e1d] px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-semibold text-white truncate">
                              {b.name}
                            </span>
                            <span className="text-[11px] font-mono-tabular text-sky-400 shrink-0">
                              {b.radioPrefix.replace('Florian Rostock ', 'FR ')}
                            </span>
                          </div>
                        ))}
                        <div className="bg-[#080e1d] px-3 py-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-blue-400 truncate">
                            Amtsverbund
                          </span>
                          <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                            7 Wehren
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 leading-relaxed">
                        <span className="text-slate-300 font-medium">Gemeinden / Orte: </span>
                        {tenant.municipalities.join(', ') || tenant.seat}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-500 font-mono-tabular">
                        {tenant.brigadeCount} {tenant.brigadeCount === 1 ? 'Wehr' : 'Wehren'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenantId(tenant.id);
                          focusLoginPanel();
                        }}
                        className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors"
                      >
                        Für diesen Bereich anmelden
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

              {/* Live Weather & Traffic Status Panel */}
              <div className="lg:col-span-7 space-y-5">
                <RegionalStatusPanel variant="login" />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Truck className="w-3.5 h-3.5 text-sky-400" />
                      <span>Fahrzeuge &amp; Einsatzbindung</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Übersicht aller Einsatzmittel, Löschwasserreserven und automatischer
                      Live-Bindung über die Lagekarte.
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
                      Getrennte Rechte für Amts-, Gemeinde- und Ortswehrführung sowie Einsatzkräfte.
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
            <span>Digitale Einsatzführung für Feuerwehren, Ämter und Kommunen</span>
          </div>
          <div className="font-mono-tabular text-slate-400">
            DV 102 · Lagekarte · BAM DGG · OpenFireMap · ISO 17840
          </div>
        </div>
      </footer>
    </div>
  );
};
