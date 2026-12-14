import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import {
  BookUser,
  Building2,
  Car,
  Droplets,
  Eye,
  FileText,
  Flame,
  GitBranch,
  HeartPulse,
  Home,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  RefreshCw,
  Shield,
  Truck,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import {
  ensureLegacyTenantMetadata,
  ensureMartinBehrensAdmin,
  getUserProfile,
  isBaselineSeeded,
  listAllTenantsForAdmin,
  listAnnouncements,
  listCommandOrders,
  listCommandPlans,
  listCommandStructures,
  listContacts,
  listIncidents,
  listMapDrawings,
  listPublicActiveTenants,
  listTacticalMarkers,
  listUsers,
  listVehicles,
  normalizeTenantId,
  saveTenantConfig,
  seedAmtWarnowWestBaseline,
  subscribeChatMessages,
  subscribeUserPresence,
  upsertUserPresence,
} from './lib/firestoreService';
import { mergePresenceWithUsers } from './lib/presenceUtils';
import { getScopedOperatorIdentity } from './lib/operatorIdentity';
import {
  TacticalFallbackExportPayload,
  exportTacticalFallbackPdf,
} from './lib/tacticalExport';
import { mergeCatalogWithFirestoreVehicles } from './lib/vehicleBinding';
import { ROSTOCK_VEHICLES_CATALOG } from './data/rostockVehiclesCatalog';
import {
  APP_BRAND_NAME,
  LOCAL_BRIGADES,
  getBrigadeById,
} from './data/warnowWest';
import { DEFAULT_TENANT_ID, PREPARED_TENANTS, TENANT_STATUS_META, getDefaultTenant } from './data/tenants';
import {
  Announcement,
  AppSection,
  BrigadeId,
  ChatMessage,
  CommandOrder,
  CommandPlan,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  MunicipalContact,
  TacticalMarker,
  TenantConfig,
  UserPresence,
  UserProfile,
  Vehicle,
  WorkScope,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { Fwdv100View } from './components/Fwdv100View';
import { IncidentsView } from './components/IncidentsView';
import { TacticalMapView } from './components/TacticalMapView';
import { VehiclesView } from './components/VehiclesView';
import { HazmatDatabaseView } from './components/HazmatDatabaseView';
import { HydrantMapView } from './components/HydrantMapView';
import { RescueSheetsView } from './components/RescueSheetsView';
import { ContactsView } from './components/ContactsView';
import { UsersView } from './components/UsersView';
import { TenantsAdminView } from './components/TenantsAdminView';
import { LiveChatPanel } from './components/LiveChatPanel';
import { PresenceDrawer } from './components/PresenceDrawer';
import { AnalogPrintSheet } from './components/AnalogPrintSheet';

interface NavItemConfig {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_GROUPS: { title: string; items: NavItemConfig[] }[] = [
  {
    title: 'Überblick',
    items: [{ id: 'dashboard', label: 'Startseite', icon: Home }],
  },
  {
    title: 'Einsatz & Lage',
    items: [
      { id: 'map', label: 'Lagekarte', icon: MapIcon },
      { id: 'manvMap', label: 'MANV-Lagekarte', icon: HeartPulse },
      { id: 'incidents', label: 'Einsatznotizen', icon: FileText },
      { id: 'fwdv100', label: 'Führung (FwDV 100)', icon: GitBranch },
      { id: 'chat', label: 'Einsatz-Chat', icon: MessageSquare },
    ],
  },
  {
    title: 'Nachschlagen & Karten',
    items: [
      { id: 'hydrants', label: 'Hydrantenkarte', icon: Droplets },
      { id: 'vehicles', label: 'Fahrzeuge', icon: Truck },
      { id: 'hazmat', label: 'Gefahrgut (BAM)', icon: Flame },
      { id: 'rescueSheets', label: 'Rettungskarten', icon: Car },
    ],
  },
  {
    title: 'Organisation',
    items: [
      { id: 'contacts', label: 'Ansprechpartner', icon: BookUser },
      { id: 'users', label: 'Benutzer & Rollen', icon: Users },
      { id: 'tenants', label: 'Ämter & Freigaben', icon: Building2, adminOnly: true },
    ],
  },
];

const SECTION_BREADCRUMBS: Record<AppSection, string> = {
  dashboard: 'Startseite',
  fwdv100: 'Führung (FwDV 100)',
  map: 'Lagekarte',
  manvMap: 'MANV- & Rettungsdienst-Lagekarte',
  chat: 'Einsatz-Chat',
  incidents: 'Einsatznotizen',
  vehicles: 'Fahrzeuge',
  hazmat: 'Gefahrgutdatenbank',
  hydrants: 'Hydrantenkarte',
  rescueSheets: 'Rettungskarten',
  contacts: 'Ansprechpartner',
  users: 'Benutzer & Rollen',
  tenants: 'Ämter & Freigaben',
};

function AppContent() {
  // Google Maps Demo Key Quota Banner State (Section 8 Case A)
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Auth & Profile State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Workspace Mode: Autark (single brigade) vs Amtsverbund (joint Amt Warnow-West)
  const [workMode, setWorkMode] = useState<WorkScope>('amt');
  const [selectedBrigadeId, setSelectedBrigadeId] = useState<BrigadeId>('staebelow');
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Admin-Only Multi-Amt Management & Private Preview State
  const [allTenants, setAllTenants] = useState<TenantConfig[]>(PREPARED_TENANTS);
  const [activeTenantId, setActiveTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [releasingPreview, setReleasingPreview] = useState(false);
  const legacyBackfillDoneRef = useRef(false);

  // Operational Data
  const [loadingData, setLoadingData] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [markers, setMarkers] = useState<TacticalMarker[]>([]);
  const [drawings, setDrawings] = useState<MapDrawing[]>([]);
  const [contacts, setContacts] = useState<MunicipalContact[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [commandPlans, setCommandPlans] = useState<CommandPlan[]>([]);
  const [commandOrders, setCommandOrders] = useState<CommandOrder[]>([]);
  const [commandStructures, setCommandStructures] = useState<CommandStructureItem[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [baselineSeeded, setBaselineSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Real-time Team Chat (Just-in-Time)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [lastReadChatCount, setLastReadChatCount] = useState(0);
  const [printIncidentId, setPrintIncidentId] = useState<string | undefined>(undefined);

  // Real-time Member Online / Offline Presence
  const [presenceEntries, setPresenceEntries] = useState<UserPresence[]>([]);
  const [presenceError, setPresenceError] = useState<string | null>(null);
  const [presenceDrawerOpen, setPresenceDrawerOpen] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());

  // Cross-view triggers
  const [openNewIncidentFlag, setOpenNewIncidentFlag] = useState(false);
  const [focusedIncidentId, setFocusedIncidentId] = useState<string | null>(null);
  const [pendingVehicleToPlace, setPendingVehicleToPlace] = useState<Vehicle | null>(null);
  const [pendingStructureToPlace, setPendingStructureToPlace] =
    useState<CommandStructureItem | null>(null);
  const [mapFocusTarget, setMapFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    incidentId?: string;
    nonce: number;
  } | null>(null);

  // Merge complete Landkreis Rostock vehicle catalog with persisted Firestore edits & custom vehicles
  const mergedVehicles = useMemo(
    () => mergeCatalogWithFirestoreVehicles(ROSTOCK_VEHICLES_CATALOG, vehicles),
    [vehicles]
  );

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const loadUserProfile = useCallback(async (user: FirebaseUser) => {
    const loaded = await getUserProfile(user.uid);
    const synced = loaded ? await ensureMartinBehrensAdmin(loaded, user.email) : null;
    setProfile(synced);
    if (synced) {
      setSelectedBrigadeId(synced.brigadeId === 'amt' ? 'staebelow' : synced.brigadeId);
      const userTenant = normalizeTenantId(synced.tenantId);
      if (synced.role !== 'amtswehrfuehrer') {
        setActiveTenantId(userTenant);
        if (userTenant !== DEFAULT_TENANT_ID) {
          setWorkMode('amt');
        }
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        try {
          await loadUserProfile(user);
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Benutzerprofil konnte nicht geladen werden.'
          );
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserProfile]);

  const isAdminUser = profile?.role === 'amtswehrfuehrer';
  const effectiveTenantId = isAdminUser
    ? normalizeTenantId(activeTenantId)
    : normalizeTenantId(profile?.tenantId);

  const effectiveBrigadeId: BrigadeId =
    isAdminUser
      ? selectedBrigadeId
      : profile?.brigadeId || 'staebelow';

  const refreshAdminTenants = useCallback(async () => {
    if (!profile) return;
    try {
      if (profile.role === 'amtswehrfuehrer') {
        const list = await listAllTenantsForAdmin();
        setAllTenants(list);
      } else {
        const pub = await listPublicActiveTenants();
        const byId = new Map<string, TenantConfig>(PREPARED_TENANTS.map((t) => [t.id, t]));
        for (const t of pub) {
          byId.set(t.id, t);
        }
        setAllTenants(Array.from(byId.values()));
      }
    } catch {
      setAllTenants(PREPARED_TENANTS);
    }
  }, [profile]);

  const refreshOperationalData = useCallback(async () => {
    if (!profile || profile.status !== 'active') return;
    setLoadingData(true);
    try {
      if (profile.role === 'amtswehrfuehrer' && !legacyBackfillDoneRef.current) {
        legacyBackfillDoneRef.current = true;
        await ensureLegacyTenantMetadata(profile);
      }
      const [
        vList,
        incList,
        tmList,
        drwList,
        cntList,
        annList,
        usrList,
        plansList,
        ordersList,
        structuresList,
        seeded,
      ] = await Promise.all([
        listVehicles(profile, workMode, effectiveBrigadeId),
        listIncidents(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listTacticalMarkers(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listMapDrawings(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listContacts(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listAnnouncements(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listUsers(profile, effectiveTenantId),
        listCommandPlans(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listCommandOrders(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        listCommandStructures(profile, workMode, effectiveBrigadeId, effectiveTenantId),
        isBaselineSeeded(),
      ]);
      setVehicles(vList);
      setIncidents(incList);
      setMarkers(tmList);
      setDrawings(drwList);
      setContacts(cntList);
      setAnnouncements(annList);
      setUsersList(usrList);
      setCommandPlans(plansList);
      setCommandOrders(ordersList);
      setCommandStructures(structuresList);
      setBaselineSeeded(seeded);
      await refreshAdminTenants();
    } finally {
      setLoadingData(false);
    }
  }, [profile, workMode, effectiveBrigadeId, effectiveTenantId, refreshAdminTenants]);

  useEffect(() => {
    if (authReady && profile && profile.status === 'active') {
      void refreshOperationalData();
    }
  }, [authReady, profile, workMode, effectiveBrigadeId, effectiveTenantId, refreshOperationalData]);

  // Real-time subscription for just-in-time written team communication (scoped per Amt + Amtshilfe)
  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active') {
      setChatMessages([]);
      setChatError(null);
      return;
    }
    const unsubscribe = subscribeChatMessages(
      effectiveTenantId,
      profile.role === 'amtswehrfuehrer',
      (msgs) => {
        setChatMessages(msgs);
        setChatError(null);
      },
      (err) => {
        setChatError(err.message || 'Echtzeit-Verbindung zum Einsatz-Chat unterbrochen.');
      }
    );
    return unsubscribe;
  }, [authReady, profile, effectiveTenantId]);

  useEffect(() => {
    if (activeSection === 'chat' || chatDrawerOpen) {
      setLastReadChatCount(chatMessages.length);
    }
  }, [activeSection, chatDrawerOpen, chatMessages.length]);

  // Real-time subscription for member online/offline presence scoped to active Amt
  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active') {
      setPresenceEntries([]);
      setPresenceError(null);
      return;
    }
    const unsubscribe = subscribeUserPresence(
      effectiveTenantId,
      profile.role === 'amtswehrfuehrer',
      (entries) => {
        setPresenceEntries(entries);
        setPresenceError(null);
        setPresenceNowMs(Date.now());
      },
      (err) => {
        setPresenceError(err.message || 'Anwesenheitsstatus konnte nicht aktualisiert werden.');
      }
    );
    return unsubscribe;
  }, [authReady, profile, effectiveTenantId]);

  // Local 30s clock tick so stale heartbeats flip from Online to Offline with zero Firestore reads
  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active') return;
    const timer = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [authReady, profile]);

  // Periodic presence heartbeat (60s while visible) + instant update on section/visibility change
  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active') return;
    const currentSectionLabel = SECTION_BREADCRUMBS[activeSection];

    const sendHeartbeat = () => {
      if (document.visibilityState === 'visible') {
        void upsertUserPresence(profile, effectiveTenantId, true, currentSectionLabel);
      }
    };

    void upsertUserPresence(profile, effectiveTenantId, true, currentSectionLabel);

    const interval = window.setInterval(sendHeartbeat, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setPresenceNowMs(Date.now());
        void upsertUserPresence(profile, effectiveTenantId, true, currentSectionLabel);
      }
    };
    const onPageExit = () => {
      void upsertUserPresence(profile, effectiveTenantId, false, '');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageExit);
    window.addEventListener('beforeunload', onPageExit);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageExit);
      window.removeEventListener('beforeunload', onPageExit);
    };
  }, [authReady, profile, effectiveTenantId, activeSection]);

  const mergedPresence = useMemo(
    () =>
      mergePresenceWithUsers(
        presenceEntries,
        usersList,
        profile,
        presenceNowMs,
        effectiveTenantId
      ),
    [presenceEntries, usersList, profile, presenceNowMs, effectiveTenantId]
  );

  const onlineMembersCount = useMemo(
    () => mergedPresence.filter((m) => m.isOnline).length,
    [mergedPresence]
  );

  const handleRegisteredProfile = (created: UserProfile) => {
    setProfile(created);
    setSelectedBrigadeId(created.brigadeId === 'amt' ? 'staebelow' : created.brigadeId);
    const createdTenant = normalizeTenantId(created.tenantId);
    setActiveTenantId(createdTenant);
    if (createdTenant !== DEFAULT_TENANT_ID) {
      setWorkMode('amt');
    }
  };

  const handleLogout = async () => {
    if (profile && profile.status === 'active') {
      await upsertUserPresence(profile, effectiveTenantId, false, '');
    }
    await signOut(auth);
    setProfile(null);
    setActiveTenantId(DEFAULT_TENANT_ID);
    setActiveSection('dashboard');
    setChatDrawerOpen(false);
    setChatMessages([]);
    setLastReadChatCount(0);
    setPresenceDrawerOpen(false);
    setPresenceEntries([]);
    setPresenceError(null);
    setVehicles([]);
    setIncidents([]);
    setMarkers([]);
    setDrawings([]);
    setContacts([]);
    setAnnouncements([]);
    setCommandPlans([]);
    setCommandOrders([]);
    setCommandStructures([]);
    setUsersList([]);
  };

  const handleSelectPreviewTenant = (tenant: TenantConfig, jumpTo?: 'dashboard' | 'map') => {
    setActiveTenantId(tenant.id);
    setMapFocusTarget({
      lat: tenant.centerLat,
      lng: tenant.centerLng,
      zoom: tenant.defaultZoom,
      nonce: Date.now(),
    });
    if (jumpTo) {
      setActiveSection(jumpTo);
    }
  };

  const handleQuickReleaseActiveTenant = async (tenant: TenantConfig) => {
    if (!profile || profile.role !== 'amtswehrfuehrer') return;
    setReleasingPreview(true);
    try {
      await saveTenantConfig(profile.uid, {
        ...tenant,
        status: 'active',
        publicOnLogin: true,
      });
      await refreshAdminTenants();
    } finally {
      setReleasingPreview(false);
    }
  };

  const handleSeedBaseline = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      await seedAmtWarnowWestBaseline(
        profile.uid,
        `${profile.displayName} (${getBrigadeById(profile.brigadeId).shortName})`
      );
      await refreshOperationalData();
    } finally {
      setSeeding(false);
    }
  };

  const handleFocusCoordinates = (lat: number, lng: number, zoom = 13) => {
    setMapFocusTarget({
      lat,
      lng,
      zoom,
      nonce: Date.now(),
    });
    setActiveSection('map');
  };

  const handleOpenIncidentOnMap = (inc: IncidentReport) => {
    setMapFocusTarget({
      lat: inc.lat,
      lng: inc.lng,
      zoom: 14,
      incidentId: inc.id,
      nonce: Date.now(),
    });
    setActiveSection('map');
  };

  const handleOpenIncidentNote = (incidentId: string) => {
    setFocusedIncidentId(incidentId);
    setActiveSection('incidents');
  };

  const handleOpenNewIncident = () => {
    setActiveSection('incidents');
    setOpenNewIncidentFlag(true);
  };

  const handleFocusMarkerOnMap = (marker: TacticalMarker) => {
    setMapFocusTarget({
      lat: marker.lat,
      lng: marker.lng,
      zoom: 15,
      incidentId: marker.incidentId || undefined,
      nonce: Date.now(),
    });
    setActiveSection('map');
  };

  const handlePlaceVehicleOnMap = (vehicle: Vehicle) => {
    setPendingVehicleToPlace(vehicle);
    setActiveSection('map');
  };

  const handlePlaceStructureOnMap = (structure: CommandStructureItem) => {
    setPendingStructureToPlace(structure);
    setActiveSection('map');
  };

  const quotaBanner = gmpQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <>
        {quotaBanner}
        <div className="min-h-screen bg-[#050914] flex items-center justify-center p-6">
          <div className="text-center space-y-2.5">
            <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center mx-auto">
              <Shield className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-white">{APP_BRAND_NAME}</div>
            <div className="text-xs text-slate-400">Anmeldestatus wird geprüft...</div>
          </div>
        </div>
      </>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <>
        {quotaBanner}
        <LoginView
          authError={authError}
          onRegisteredProfile={handleRegisteredProfile}
        />
      </>
    );
  }

  if (profile.status === 'disabled') {
    return (
      <>
        {quotaBanner}
        <div className="min-h-screen bg-[#050914] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0b1224] border border-slate-800 rounded-xl p-8 space-y-4">
            <h1 className="text-lg font-bold text-white">Zugang derzeit gesperrt</h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Ihr Konto wurde durch die Wehrführung oder Administration deaktiviert. Bitte wenden
              Sie sich an Ihre zuständige Führungskraft bzw. den Inhaber der Plattform.
            </p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors"
            >
              Abmelden
            </button>
          </div>
        </div>
      </>
    );
  }

  const isAdmin = profile.role === 'amtswehrfuehrer';
  const activeBrigadeMeta = getBrigadeById(effectiveBrigadeId);
  const activeTenant: TenantConfig =
    allTenants.find((t) => t.id === effectiveTenantId) ||
    PREPARED_TENANTS.find((t) => t.id === effectiveTenantId) ||
    getDefaultTenant();
  const scopedProfileIdentity = getScopedOperatorIdentity(profile, activeTenant);
  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || isAdmin),
  })).filter((group) => group.items.length > 0);
  const isPrivateAdminPreview = isAdmin && activeTenant.status !== 'active';
  const unreadChatCount = Math.max(0, chatMessages.length - lastReadChatCount);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#070d1d] text-slate-100 border-r border-slate-800/90">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-slate-800/90 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white leading-tight truncate">
              {APP_BRAND_NAME}
            </div>
            <div className="text-[11px] text-sky-400 truncate">{activeTenant.shortName}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Menü schließen"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Admin-Only Private Tenant Switcher */}
      {isAdmin && (
        <div className="px-4 py-3 border-b border-slate-800/90 bg-[#081024] space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-400">Inhaber-Ansicht (Amt)</span>
            <span className={`font-medium ${TENANT_STATUS_META[activeTenant.status].textClass}`}>
              {TENANT_STATUS_META[activeTenant.status].shortLabel}
            </span>
          </div>
          <select
            value={activeTenant.id}
            onChange={(e) => {
              const target = allTenants.find((t) => t.id === e.target.value);
              if (target) handleSelectPreviewTenant(target);
            }}
            className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-700 rounded-md bg-[#050914] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            {allTenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.status === 'active' ? '(Aktiv)' : t.status === 'prepared' ? '(Vorbereitet)' : '(Gesperrt)'}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Workspace Mode Switcher (Autark vs. Amtsverbund — full brigade mode for Amt Warnow-West) */}
      {activeTenant.id === DEFAULT_TENANT_ID ? (
        <div className="p-4 border-b border-slate-800/90 bg-[#0a1122] space-y-2.5">
          <div className="text-[11px] font-semibold text-slate-400">Arbeitsmodus</div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#050914] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setWorkMode('amt')}
              className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                workMode === 'amt'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Amtsverbund
            </button>
            <button
              type="button"
              onClick={() => setWorkMode('brigade')}
              className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                workMode === 'brigade'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Autark
            </button>
          </div>

          {workMode === 'brigade' ? (
            isAdmin ? (
              <select
                value={selectedBrigadeId}
                onChange={(e) => setSelectedBrigadeId(e.target.value as BrigadeId)}
                className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-700 rounded-md bg-[#050914] text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {LOCAL_BRIGADES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="text-xs text-slate-200 font-medium truncate">
                Eigenständig: {activeBrigadeMeta.name}
              </div>
            )
          ) : (
            <div className="text-[11px] text-slate-400 truncate">{activeTenant.name}</div>
          )}
        </div>
      ) : (
        <div className="px-4 py-3 border-b border-slate-800/90 bg-[#0a1122] space-y-1">
          <div className="text-[11px] font-semibold text-slate-400">Aktiver Führungsbereich</div>
          <div className="text-xs font-semibold text-white truncate">{activeTenant.name}</div>
          <div className="text-[11px] text-slate-400 truncate">
            {activeTenant.seat} · Isoliert + Amtshilfe
          </div>
        </div>
      )}

      {/* Grouped Primary Navigation */}
      <nav aria-label="Hauptnavigation" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {visibleNavGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
              {group.title}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:bg-[#111b33] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'chat' && unreadChatCount > 0 && !active && (
                    <span className="font-mono-tabular text-[11px] font-semibold text-emerald-400 shrink-0">
                      +{unreadChatCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Quick Trigger: Kameraden Online / Offline */}
      <div className="px-3 py-2.5 border-t border-slate-800/90 bg-[#081024]">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setChatDrawerOpen(false);
            setPresenceDrawerOpen(true);
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors text-left ${
            presenceDrawerOpen
              ? 'bg-blue-600/20 border-blue-500/60 text-white'
              : 'bg-[#0b1224] border-slate-800 hover:border-slate-700 hover:bg-[#111b33] text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">Kameraden</div>
              <div className="text-[11px] text-slate-400 font-mono-tabular truncate">
                {onlineMembersCount} online · {Math.max(0, mergedPresence.length - onlineMembersCount)} offline
              </div>
            </div>
          </div>
          <Users className="w-4 h-4 text-sky-400 shrink-0" />
        </button>
      </div>

      {/* Account Footer */}
      <div className="p-4 border-t border-slate-800/90 space-y-3 bg-[#060b18]">
        <div className="min-w-0">
          <div className="text-xs font-bold text-white truncate">
            {scopedProfileIdentity.displayName}
          </div>
          {!scopedProfileIdentity.isMaskedForTenant ? (
            <div className="text-[11px] text-slate-400 truncate">
              {scopedProfileIdentity.username ? `@${scopedProfileIdentity.username} · ` : ''}
              {scopedProfileIdentity.unitLabel}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 truncate">
              Ansicht in {activeTenant.shortName}
            </div>
          )}
          <div className="text-[11px] text-sky-400 font-medium truncate">
            {scopedProfileIdentity.isOwner ? 'Inhaber' : scopedProfileIdentity.roleLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 border border-slate-700/80 hover:bg-[#111b33] rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Abmelden
        </button>
      </div>
    </div>
  );

  const buildFallbackExportPayload = (incidentId?: string): TacticalFallbackExportPayload => {
    const targetIncident = incidentId
      ? incidents.find((i) => i.id === incidentId) || null
      : null;
    const scopedMarkers = targetIncident
      ? markers.filter((m) => m.incidentId === targetIncident.id || !m.incidentId)
      : markers;
    const scopedDrawings = targetIncident
      ? drawings.filter((d) => d.incidentId === targetIncident.id || !d.incidentId)
      : drawings;
    const scopedPlan = targetIncident
      ? commandPlans.find((p) => p.incidentId === targetIncident.id) || null
      : commandPlans[0] || null;
    const scopedStructures = targetIncident
      ? commandStructures.filter((s) => s.incidentId === targetIncident.id)
      : commandStructures;
    const scopedOrders = targetIncident
      ? commandOrders.filter((o) => o.incidentId === targetIncident.id)
      : commandOrders;

    return {
      tenant: activeTenant,
      incident: targetIncident,
      markers: scopedMarkers,
      drawings: scopedDrawings,
      vehicles: mergedVehicles,
      commandPlan: scopedPlan,
      commandStructures: scopedStructures,
      commandOrders: scopedOrders,
    };
  };

  const handleExportFallbackPdf = (incidentId?: string) => {
    exportTacticalFallbackPdf(buildFallbackExportPayload(incidentId));
  };

  const handlePrintFallback = (incidentId?: string) => {
    setPrintIncidentId(incidentId);
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const printPayload = buildFallbackExportPayload(printIncidentId);

  return (
    <>
      <div className="no-print min-h-screen bg-[#050914] text-slate-100 flex flex-col">
        {quotaBanner}

        <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar (260px) */}
        <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-[270px] max-w-[85vw] h-full">{sidebarContent}</div>
            <div
              className="flex-1 bg-black/70"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          </div>
        )}

        {/* Main Workspace Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-[#080e1d]/95 backdrop-blur-sm border-b border-slate-800/90 px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white"
                aria-label="Navigation öffnen"
              >
                <Menu className="w-5 h-5" />
              </button>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-xs sm:text-sm text-slate-400 min-w-0"
              >
                <span className="font-semibold text-slate-300 whitespace-nowrap shrink-0">
                  {activeTenant.id === DEFAULT_TENANT_ID
                    ? workMode === 'amt'
                      ? `${APP_BRAND_NAME} · ${activeTenant.shortName}`
                      : activeBrigadeMeta.name
                    : `${APP_BRAND_NAME} · ${activeTenant.shortName}`}
                </span>
                <span aria-hidden="true" className="text-slate-600">/</span>
                <span className="font-bold text-white truncate">
                  {SECTION_BREADCRUMBS[activeSection]}
                </span>
              </nav>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setChatDrawerOpen(false);
                  setPresenceDrawerOpen((o) => !o);
                }}
                title="Online- und Offline-Status der Kameraden anzeigen"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  presenceDrawerOpen
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0b1224] border-slate-800 text-slate-200 hover:bg-[#121d38] hover:border-slate-700'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>Kameraden</span>
                <span className="font-mono-tabular text-[11px] font-semibold text-emerald-300">
                  {onlineMembersCount}/{mergedPresence.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPresenceDrawerOpen(false);
                  setChatDrawerOpen((o) => !o);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  chatDrawerOpen
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0b1224] border-slate-800 text-slate-200 hover:bg-[#121d38] hover:border-slate-700'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                <span>Chat</span>
                {unreadChatCount > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-emerald-300">
                    +{unreadChatCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => void refreshOperationalData()}
                disabled={loadingData}
                title="Daten neu laden"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0b1224] border border-slate-800 hover:bg-[#121d38] hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-sky-400 ${loadingData ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Aktualisieren</span>
              </button>
            </div>
          </header>

          {/* Private Admin Preview Banner when viewing an unreleased Amt */}
          {isPrivateAdminPreview && (
            <div className="bg-blue-950/50 border-b border-blue-500/30 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-sky-200">
                <Eye className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  <strong className="text-white">Inhaber-Vorschau:</strong> Sie betrachten{' '}
                  <strong className="text-white">{activeTenant.name}</strong> ({TENANT_STATUS_META[activeTenant.status].label}). Dieser Bereich ist für Dritte noch nicht sichtbar.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={releasingPreview}
                  onClick={() => void handleQuickReleaseActiveTenant(activeTenant)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {releasingPreview ? 'Wird freigegeben...' : 'Jetzt freigeben'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectPreviewTenant(getDefaultTenant(), 'dashboard')}
                  className="px-3 py-1 text-xs font-medium text-slate-300 hover:text-white border border-slate-700/80 rounded-md whitespace-nowrap"
                >
                  Zurück zu Amt Warnow-West
                </button>
              </div>
            </div>
          )}

          {/* Main Viewport */}
          <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1440px] w-full mx-auto">
            {activeSection === 'dashboard' && (
              <DashboardView
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                incidents={incidents}
                vehicles={mergedVehicles}
                markers={markers}
                drawings={drawings}
                announcements={announcements}
                chatMessages={chatMessages}
                chatError={chatError}
                commandStructures={commandStructures}
                commandOrders={commandOrders}
                baselineSeeded={baselineSeeded}
                seeding={seeding}
                onSeedBaseline={handleSeedBaseline}
                onRefresh={refreshOperationalData}
                onNavigate={setActiveSection}
                onOpenNewIncident={handleOpenNewIncident}
                onFocusCoordinates={handleFocusCoordinates}
                onOpenIncidentOnMap={handleOpenIncidentOnMap}
                onExportFallbackPdf={handleExportFallbackPdf}
                onPrintFallback={handlePrintFallback}
              />
            )}

            {activeSection === 'fwdv100' && (
              <Fwdv100View
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                incidents={incidents}
                vehicles={mergedVehicles}
                markers={markers}
                commandPlans={commandPlans}
                commandOrders={commandOrders}
                commandStructures={commandStructures}
                loading={loadingData}
                onRefresh={refreshOperationalData}
                onPlaceStructureOnMap={handlePlaceStructureOnMap}
                onOpenIncidentOnMap={handleOpenIncidentOnMap}
                onExportFallbackPdf={handleExportFallbackPdf}
                onPrintFallback={handlePrintFallback}
              />
            )}

            {activeSection === 'map' && (
              <TacticalMapView
                key="standard-tactical-map"
                mapVariant="standard"
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                markers={markers}
                drawings={drawings}
                incidents={incidents}
                vehicles={mergedVehicles}
                commandStructures={commandStructures}
                focusTarget={mapFocusTarget}
                pendingVehicleToPlace={pendingVehicleToPlace}
                onConsumePendingVehicle={() => setPendingVehicleToPlace(null)}
                pendingStructureToPlace={pendingStructureToPlace}
                onConsumePendingStructure={() => setPendingStructureToPlace(null)}
                onRefresh={refreshOperationalData}
                onOpenIncidentNote={handleOpenIncidentNote}
                onExportFallbackPdf={handleExportFallbackPdf}
                onPrintFallback={handlePrintFallback}
              />
            )}

            {activeSection === 'manvMap' && (
              <TacticalMapView
                key="manv-tactical-map"
                mapVariant="manv"
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                markers={markers}
                drawings={drawings}
                incidents={incidents}
                vehicles={mergedVehicles}
                commandStructures={commandStructures}
                focusTarget={mapFocusTarget}
                pendingVehicleToPlace={pendingVehicleToPlace}
                onConsumePendingVehicle={() => setPendingVehicleToPlace(null)}
                pendingStructureToPlace={pendingStructureToPlace}
                onConsumePendingStructure={() => setPendingStructureToPlace(null)}
                onRefresh={refreshOperationalData}
                onOpenIncidentNote={handleOpenIncidentNote}
                onExportFallbackPdf={handleExportFallbackPdf}
                onPrintFallback={handlePrintFallback}
              />
            )}

            {activeSection === 'chat' && (
              <LiveChatPanel
                currentUser={profile}
                activeTenant={activeTenant}
                incidents={incidents}
                messages={chatMessages}
                chatError={chatError}
                variant="full"
                onlineCount={onlineMembersCount}
                onOpenPresence={() => setPresenceDrawerOpen(true)}
              />
            )}

            {activeSection === 'incidents' && (
              <IncidentsView
                currentUser={profile}
                activeTenant={activeTenant}
                allTenants={allTenants}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                incidents={incidents}
                vehicles={mergedVehicles}
                markers={markers}
                drawings={drawings}
                loading={loadingData}
                initialOpenCreate={openNewIncidentFlag}
                focusedIncidentId={focusedIncidentId}
                onConsumeOpenCreate={() => setOpenNewIncidentFlag(false)}
                onClearFocusedIncident={() => setFocusedIncidentId(null)}
                onRefresh={refreshOperationalData}
                onOpenOnMap={handleOpenIncidentOnMap}
              />
            )}

            {activeSection === 'vehicles' && (
              <VehiclesView
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                vehicles={mergedVehicles}
                markers={markers}
                loading={loadingData}
                onRefresh={refreshOperationalData}
                onFocusMarker={handleFocusMarkerOnMap}
                onPlaceOnMap={handlePlaceVehicleOnMap}
              />
            )}

            {activeSection === 'hazmat' && <HazmatDatabaseView />}

            {activeSection === 'hydrants' && <HydrantMapView activeTenant={activeTenant} />}

            {activeSection === 'rescueSheets' && <RescueSheetsView />}

            {activeSection === 'contacts' && (
              <ContactsView
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                contacts={contacts}
                loading={loadingData}
                onRefresh={refreshOperationalData}
              />
            )}

            {activeSection === 'users' && (
              <UsersView
                currentUser={profile}
                activeTenant={activeTenant}
                currentEmail={firebaseUser.email || ''}
                users={usersList}
                presenceList={mergedPresence}
                presenceNowMs={presenceNowMs}
                loading={loadingData}
                onRefresh={refreshOperationalData}
                onProfileUpdated={async () => {
                  if (firebaseUser) await loadUserProfile(firebaseUser);
                }}
              />
            )}

            {activeSection === 'tenants' && isAdmin && (
              <TenantsAdminView
                currentUser={profile}
                tenants={allTenants}
                activeTenantId={activeTenant.id}
                loading={loadingData}
                onSelectPreviewTenant={handleSelectPreviewTenant}
                onRefreshTenants={refreshAdminTenants}
              />
            )}
          </main>
        </div>
      </div>

      {/* Global Slide-Over Real-Time Chat Drawer */}
      {chatDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="flex-1 bg-black/55"
            onClick={() => setChatDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="w-full max-w-[440px] h-full border-l border-slate-800 shadow-2xl">
            <LiveChatPanel
              currentUser={profile}
              activeTenant={activeTenant}
              incidents={incidents}
              messages={chatMessages}
              chatError={chatError}
              variant="drawer"
              onlineCount={onlineMembersCount}
              onOpenPresence={() => {
                setChatDrawerOpen(false);
                setPresenceDrawerOpen(true);
              }}
              onClose={() => setChatDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Global Slide-Over Presence Drawer (Online / Offline across own brigade & entire Amt) */}
      <PresenceDrawer
        open={presenceDrawerOpen}
        currentUser={profile}
        activeTenant={activeTenant}
        members={mergedPresence}
        nowMs={presenceNowMs}
        presenceError={presenceError}
        onClose={() => setPresenceDrawerOpen(false)}
        onOpenChat={() => setChatDrawerOpen(true)}
        onOpenUsers={() => setActiveSection('users')}
      />
    </div>

    {/* Dedicated A4-Landscape Print Sheet for Analog Fallback (Magnetic Board / Foils) */}
    <AnalogPrintSheet
      tenant={printPayload.tenant}
      incident={printPayload.incident}
      markers={printPayload.markers}
      drawings={printPayload.drawings}
      vehicles={printPayload.vehicles}
      commandPlan={printPayload.commandPlan}
      commandStructures={printPayload.commandStructures}
      commandOrders={printPayload.commandOrders}
    />
  </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
