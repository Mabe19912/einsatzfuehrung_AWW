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
  ClipboardList,
  Droplets,
  Eye,
  FileText,
  Flame,
  FlaskConical,
  FolderArchive,
  FolderKanban,
  Gauge,
  GitBranch,
  HeartPulse,
  History,
  Home,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Monitor,
  PictureInPicture2,
  RefreshCw,
  RotateCcw,
  Ruler,
  Shield,
  Truck,
  Unlock,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import {
  createFmsEntry,
  createScbaLog,
  deleteFmsEntry,
  deleteScbaLog,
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
  listFmsEntries,
  listIncidents,
  listMapDrawings,
  listPublicActiveTenants,
  listScbaLogs,
  listTacticalMarkers,
  listUsers,
  listVehicles,
  normalizeTenantId,
  saveTenantConfig,
  seedAmtWarnowWestBaseline,
  subscribeChatMessages,
  subscribeFmsEntries,
  subscribeIncidents,
  subscribeMapDrawings,
  subscribeTacticalMarkers,
  subscribeUserPresence,
  subscribeUsers,
  updateFmsEntry,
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
  FmsEntry,
  IncidentReport,
  MapDrawing,
  MunicipalContact,
  ScbaDeploymentRecord,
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
import { Fwdv100PracticeHandlers, Fwdv100View } from './components/Fwdv100View';
import { IncidentsPracticeHandlers, IncidentsView } from './components/IncidentsView';
import { TacticalMapPracticeHandlers, TacticalMapView } from './components/TacticalMapView';
import { VehiclesView } from './components/VehiclesView';
import { HazmatDatabaseView } from './components/HazmatDatabaseView';
import { HydrantMapView } from './components/HydrantMapView';
import { RescueSheetsView } from './components/RescueSheetsView';
import { ContactsView } from './components/ContactsView';
import { UsersView } from './components/UsersView';
import { TenantsAdminView } from './components/TenantsAdminView';
import { ChatPracticeHandlers, LiveChatPanel } from './components/LiveChatPanel';
import { PresenceDrawer } from './components/PresenceDrawer';
import { AnalogPrintSheet } from './components/AnalogPrintSheet';
import { Regis300BoardView } from './components/Regis300BoardView';
import { ScbaArchiveView } from './components/ScbaArchiveView';
import { FmsLroWorkspaceView } from './components/FmsLroWorkspaceView';
import { FueSkiDiagram } from './components/FueSkiDiagram';
import { HandoverBriefingModal, HandoverPrintSheet } from './components/HandoverBriefingModal';
import { ElwMonitorView } from './components/ElwMonitorView';
import { FloatingMapWindow } from './components/FloatingMapWindow';
import { WaterCalculatorView } from './components/WaterCalculatorView';
import {
  PracticeSandboxData,
  createPracticeScenario,
  loadPracticeSandbox,
  savePracticeSandbox,
  subscribePracticeSandbox,
} from './lib/practiceSandbox';
import { createDefaultRegisBoard, saveRegisBoard } from './lib/regisStore';
import { broadcastTacticalSync, subscribeTacticalSync } from './lib/tacticalSyncBus';

interface NavItemConfig {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const LEFT_NAV_GROUPS: { title: string; items: NavItemConfig[] }[] = [
  {
    title: 'Überblick',
    items: [{ id: 'dashboard', label: 'Startseite', icon: Home }],
  },
  {
    title: 'Lage & Führung',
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
];

const RIGHT_ORG_ITEMS: NavItemConfig[] = [
  { id: 'contacts', label: 'Ansprechpartner', icon: BookUser },
  { id: 'users', label: 'Benutzer & Rollen', icon: Users },
  { id: 'tenants', label: 'Ämter & Freigaben', icon: Building2, adminOnly: true },
];

const SECTION_BREADCRUMBS: Record<AppSection, string> = {
  dashboard: 'Startseite',
  fwdv100: 'Führung (FwDV 100)',
  map: 'Lagekarte',
  manvMap: 'MANV- & Rettungsdienst-Lagekarte',
  waterCalc: 'Wasser- & Förderrechner',
  asue: 'Atemschutzüberwachung (FwDV 7)',
  asueArchive: 'Atemschutzablage (Fox.112)',
  fmsLro: 'Führungsmittel (FMS LRO)',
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
  const [mobileRightNavOpen, setMobileRightNavOpen] = useState(false);
  const [mapAutoOpenTool, setMapAutoOpenTool] = useState<{
    tool: 'measure' | 'replay';
    nonce: number;
  } | null>(null);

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
  const [scbaLogs, setScbaLogs] = useState<ScbaDeploymentRecord[]>([]);
  const [fmsEntries, setFmsEntries] = useState<FmsEntry[]>([]);
  const [practiceScbaLogs, setPracticeScbaLogs] = useState<ScbaDeploymentRecord[]>([]);
  const [practiceFmsEntries, setPracticeFmsEntries] = useState<FmsEntry[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [baselineSeeded, setBaselineSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Real-time Team Chat (Just-in-Time)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [lastReadChatCount, setLastReadChatCount] = useState(0);
  const [printIncidentId, setPrintIncidentId] = useState<string | undefined>(undefined);
  const [printMode, setPrintMode] = useState<'analog' | 'handover'>('analog');

  // Real-time Member Online / Offline Presence
  const [presenceEntries, setPresenceEntries] = useState<UserPresence[]>([]);
  const [presenceError, setPresenceError] = useState<string | null>(null);
  const [presenceDrawerOpen, setPresenceDrawerOpen] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());

  // Dedicated 2nd-Monitor / Separate Browser Window Pop-out URL parameters (?popout=map|manvMap|monitor|fueski&tenant=...&practice=1)
  const initialPopout = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('popout');
    const tenant = params.get('tenant') || '';
    const incident = params.get('incident') || '';
    const practice = params.get('practice') === '1';
    return {
      mode:
        mode === 'map' || mode === 'manvMap' || mode === 'monitor' || mode === 'fueski'
          ? (mode as 'map' | 'manvMap' | 'monitor' | 'fueski')
          : null,
      tenant,
      incident,
      practice,
    };
  }, []);

  const [standaloneFueskiIncidentId, setStandaloneFueskiIncidentId] = useState<string>(
    initialPopout.incident
  );

  // Floating Movable Map Window, ELW Monitor, Handover Briefing & Übungsmodus (Dienstabend)
  const [floatingMapVariant, setFloatingMapVariant] = useState<'standard' | 'manv' | null>(null);
  const [elwMonitorOpen, setElwMonitorOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [handoverIncidentId, setHandoverIncidentId] = useState<string | undefined>(undefined);
  const [practiceMode, setPracticeMode] = useState<boolean>(initialPopout.practice);
  const [practiceSandbox, setPracticeSandbox] = useState<PracticeSandboxData | null>(null);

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
      } else if (initialPopout.tenant) {
        setActiveTenantId(normalizeTenantId(initialPopout.tenant));
      }
    }
  }, [initialPopout.tenant]);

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
        scbaList,
        fmsList,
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
        listScbaLogs(effectiveTenantId, profile.role === 'amtswehrfuehrer'),
        listFmsEntries(effectiveTenantId, profile.role === 'amtswehrfuehrer'),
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
      setScbaLogs(scbaList);
      setFmsEntries(fmsList);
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

  // Real-time sync for Lagekarte (ELW-Ansicht <-> alle Lagekartenführer live via onSnapshot)
  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active' || practiceMode) return;
    const isAdminFlag = profile.role === 'amtswehrfuehrer';
    const filterScope = <T extends { scope: WorkScope; brigadeId: BrigadeId }>(items: T[]): T[] => {
      if (workMode === 'amt') return items;
      return items.filter((item) => item.brigadeId === effectiveBrigadeId);
    };

    const unsubMarkers = subscribeTacticalMarkers(
      effectiveTenantId,
      isAdminFlag,
      (list) => setMarkers(filterScope(list)),
      () => undefined
    );
    const unsubDrawings = subscribeMapDrawings(
      effectiveTenantId,
      isAdminFlag,
      (list) => setDrawings(filterScope(list)),
      () => undefined
    );
    const unsubIncidents = subscribeIncidents(
      effectiveTenantId,
      isAdminFlag,
      (list) => setIncidents(filterScope(list)),
      () => undefined
    );
    const unsubFms = subscribeFmsEntries(
      effectiveTenantId,
      isAdminFlag,
      (list) => setFmsEntries(list),
      () => undefined
    );

    return () => {
      unsubMarkers();
      unsubDrawings();
      unsubIncidents();
      unsubFms();
    };
  }, [authReady, profile, effectiveTenantId, workMode, effectiveBrigadeId, practiceMode]);

  // Cross-tab / cross-window instant sync (2nd Monitor <-> ELW-Ansicht <-> Lagekarte / MANV-Lagekarte)
  const handleOptimisticMoveMarker = useCallback(
    (markerId: string, lat: number, lng: number) => {
      setMarkers((prev) =>
        prev.map((m) => (m.id === markerId ? { ...m, lat, lng } : m))
      );
      broadcastTacticalSync({
        tenantId: effectiveTenantId,
        kind: 'marker_move',
        markerId,
        lat,
        lng,
      });
    },
    [effectiveTenantId]
  );

  const handleBroadcastTacticalSync = useCallback(() => {
    broadcastTacticalSync({
      tenantId: effectiveTenantId,
      kind: 'refresh',
    });
  }, [effectiveTenantId]);

  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active' || practiceMode) return;
    return subscribeTacticalSync(effectiveTenantId, (ev) => {
      if (
        ev.kind === 'marker_move' &&
        ev.markerId &&
        typeof ev.lat === 'number' &&
        typeof ev.lng === 'number'
      ) {
        const nextLat = ev.lat;
        const nextLng = ev.lng;
        setMarkers((prev) =>
          prev.map((m) => (m.id === ev.markerId ? { ...m, lat: nextLat, lng: nextLng } : m))
        );
        return;
      }
      if (ev.kind === 'refresh') {
        void refreshOperationalData();
      }
    });
  }, [authReady, profile, effectiveTenantId, practiceMode, refreshOperationalData]);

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

  // Real-time subscription for registered users so newly registered accounts appear immediately
  useEffect(() => {
    if (!authReady || !profile || profile.status !== 'active') {
      return;
    }
    const unsubscribe = subscribeUsers(
      profile,
      (list) => setUsersList(list),
      () => undefined
    );
    return unsubscribe;
  }, [authReady, profile]);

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

  const tenantScopedUsers = useMemo(
    () =>
      usersList.filter((u) => normalizeTenantId(u.tenantId) === effectiveTenantId),
    [usersList, effectiveTenantId]
  );

  const mergedPresence = useMemo(
    () =>
      mergePresenceWithUsers(
        presenceEntries,
        tenantScopedUsers,
        profile,
        presenceNowMs,
        effectiveTenantId
      ),
    [presenceEntries, tenantScopedUsers, profile, presenceNowMs, effectiveTenantId]
  );

  const onlineMembersCount = useMemo(
    () => mergedPresence.filter((m) => m.isOnline).length,
    [mergedPresence]
  );

  // Load & sync isolated Übungsmodus sandbox whenever Practice Mode or active tenant changes
  const activeTenantForPractice = useMemo(
    () =>
      allTenants.find((t) => t.id === effectiveTenantId) ||
      PREPARED_TENANTS.find((t) => t.id === effectiveTenantId) ||
      getDefaultTenant(),
    [allTenants, effectiveTenantId]
  );

  useEffect(() => {
    if (!practiceMode || !profile) return;
    setPracticeSandbox(loadPracticeSandbox(activeTenantForPractice, profile));
    try {
      const scbaRaw = window.localStorage.getItem(`practice_scba_${activeTenantForPractice.id}`);
      setPracticeScbaLogs(scbaRaw ? (JSON.parse(scbaRaw) as ScbaDeploymentRecord[]) : []);
      const fmsRaw = window.localStorage.getItem(`practice_fms_${activeTenantForPractice.id}`);
      setPracticeFmsEntries(fmsRaw ? (JSON.parse(fmsRaw) as FmsEntry[]) : []);
    } catch {
      setPracticeScbaLogs([]);
      setPracticeFmsEntries([]);
    }
    return subscribePracticeSandbox(activeTenantForPractice.id, (incoming) => {
      setPracticeSandbox(incoming);
    });
  }, [practiceMode, activeTenantForPractice, profile]);

  const mutatePracticeSandbox = useCallback(
    (updater: (prev: PracticeSandboxData) => PracticeSandboxData) => {
      setPracticeSandbox((prev) => {
        if (!prev || !profile) return prev;
        const next: PracticeSandboxData = {
          ...updater(prev),
          updatedAtMs: Date.now(),
        };
        savePracticeSandbox(activeTenantForPractice.id, next);
        return next;
      });
    },
    [activeTenantForPractice.id, profile]
  );

  const handleResetPracticeScenario = useCallback(() => {
    if (!profile) return;
    const fresh = createPracticeScenario(activeTenantForPractice, profile);
    savePracticeSandbox(activeTenantForPractice.id, fresh);
    setPracticeSandbox(fresh);
    setPracticeScbaLogs([]);
    setPracticeFmsEntries([]);
    try {
      window.localStorage.removeItem(`practice_scba_${activeTenantForPractice.id}`);
      window.localStorage.removeItem(`practice_fms_${activeTenantForPractice.id}`);
    } catch {
      // ignore storage errors
    }
    saveRegisBoard(
      activeTenantForPractice.id,
      true,
      createDefaultRegisBoard(getScopedOperatorIdentity(profile, activeTenantForPractice).displayName)
    );
  }, [activeTenantForPractice, profile]);

  const practiceMapHandlers = useMemo<TacticalMapPracticeHandlers | undefined>(() => {
    if (!practiceMode || !profile) return undefined;
    return {
      createIncident: (payload) => {
        const id = `practice_inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          incidents: [
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
            ...prev.incidents,
          ],
        }));
        return id;
      },
      updateIncident: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          incidents: prev.incidents.map((inc) => (inc.id === id ? { ...inc, ...patch } : inc)),
        }));
      },
      createMarker: (payload) => {
        const id = `practice_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          markers: [
            ...prev.markers,
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
          ],
        }));
        return id;
      },
      updateMarker: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          markers: prev.markers.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        }));
      },
      deleteMarker: (id) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          markers: prev.markers.filter((m) => m.id !== id),
        }));
      },
      createDrawing: (payload) => {
        const id = `practice_d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          drawings: [
            ...prev.drawings,
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
          ],
        }));
        return id;
      },
      deleteDrawing: (id) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          drawings: prev.drawings.filter((d) => d.id !== id),
        }));
      },
    };
  }, [practiceMode, profile, mutatePracticeSandbox]);

  const practiceChatHandlers = useMemo<ChatPracticeHandlers | undefined>(() => {
    if (!practiceMode || !profile) return undefined;
    return {
      sendMessage: (payload) => {
        const id = `practice_chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          chatMessages: [
            ...prev.chatMessages,
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: new Date(),
            },
          ],
        }));
      },
      deleteMessage: (id) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          chatMessages: prev.chatMessages.filter((m) => m.id !== id),
        }));
      },
    };
  }, [practiceMode, profile, mutatePracticeSandbox]);

  const practiceFwdvHandlers = useMemo<Fwdv100PracticeHandlers | undefined>(() => {
    if (!practiceMode || !profile) return undefined;
    return {
      createPlan: (payload) => {
        const id = `practice_plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandPlans: [
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
            ...prev.commandPlans,
          ],
        }));
        return id;
      },
      updatePlan: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandPlans: prev.commandPlans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
      },
      createStructure: (payload) => {
        const id = `practice_st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandStructures: [
            ...prev.commandStructures,
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
          ],
        }));
        return id;
      },
      updateStructure: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandStructures: prev.commandStructures.map((s) =>
            s.id === id ? { ...s, ...patch } : s
          ),
        }));
      },
      deleteStructure: (id) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandStructures: prev.commandStructures.filter((s) => s.id !== id),
        }));
      },
      createOrder: (payload) => {
        const id = `practice_ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandOrders: [
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
            ...prev.commandOrders,
          ],
        }));
        return id;
      },
      updateOrder: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandOrders: prev.commandOrders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        }));
      },
      deleteOrder: (id) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          commandOrders: prev.commandOrders.filter((o) => o.id !== id),
        }));
      },
      updateIncident: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          incidents: prev.incidents.map((inc) => (inc.id === id ? { ...inc, ...patch } : inc)),
        }));
      },
    };
  }, [practiceMode, profile, mutatePracticeSandbox]);

  const practiceIncidentsHandlers = useMemo<IncidentsPracticeHandlers | undefined>(() => {
    if (!practiceMode || !profile) return undefined;
    return {
      createIncident: (payload) => {
        const id = `practice_inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          incidents: [
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
            ...prev.incidents,
          ],
        }));
        return id;
      },
      updateIncident: (id, patch) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          incidents: prev.incidents.map((inc) => (inc.id === id ? { ...inc, ...patch } : inc)),
        }));
      },
      deleteIncident: (id) => {
        mutatePracticeSandbox((prev) => ({
          ...prev,
          incidents: prev.incidents.filter((inc) => inc.id !== id),
          markers: prev.markers.filter((m) => m.incidentId !== id),
          drawings: prev.drawings.filter((d) => d.incidentId !== id),
        }));
      },
      createMarker: (payload) => {
        const id = `practice_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        mutatePracticeSandbox((prev) => ({
          ...prev,
          markers: [
            ...prev.markers,
            {
              id,
              ...payload,
              createdBy: profile.uid,
              createdAt: { seconds: Math.floor(Date.now() / 1000) },
            },
          ],
        }));
        return id;
      },
    };
  }, [practiceMode, profile, mutatePracticeSandbox]);

  const handlePracticeLogRegis = useCallback(
    (incidentId: string, appendedText: string) => {
      mutatePracticeSandbox((prev) => ({
        ...prev,
        incidents: prev.incidents.map((inc) =>
          inc.id === incidentId
            ? {
                ...inc,
                summary: inc.summary ? `${inc.summary}\n${appendedText}` : appendedText,
              }
            : inc
        ),
      }));
    },
    [mutatePracticeSandbox]
  );

  const handleCreateScbaLog = useCallback(
    async (payload: Omit<ScbaDeploymentRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => {
      if (!profile) return;
      if (practiceMode) {
        const nextRec: ScbaDeploymentRecord = {
          id: `practice_scba_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ...payload,
          createdBy: profile.uid,
        };
        setPracticeScbaLogs((prev) => {
          const updated = [nextRec, ...prev];
          try {
            window.localStorage.setItem(
              `practice_scba_${activeTenantForPractice.id}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore storage errors
          }
          return updated;
        });
        return;
      }
      await createScbaLog(profile.uid, payload);
      const fresh = await listScbaLogs(effectiveTenantId, profile.role === 'amtswehrfuehrer');
      setScbaLogs(fresh);
    },
    [profile, practiceMode, activeTenantForPractice.id, effectiveTenantId]
  );

  const handleDeleteScbaLog = useCallback(
    async (id: string) => {
      if (!profile) return;
      if (practiceMode) {
        setPracticeScbaLogs((prev) => {
          const updated = prev.filter((r) => r.id !== id);
          try {
            window.localStorage.setItem(
              `practice_scba_${activeTenantForPractice.id}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore
          }
          return updated;
        });
        return;
      }
      await deleteScbaLog(id);
      setScbaLogs((prev) => prev.filter((r) => r.id !== id));
    },
    [profile, practiceMode, activeTenantForPractice.id]
  );

  const handleCreateFmsEntry = useCallback(
    async (payload: Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => {
      if (!profile) return;
      if (practiceMode) {
        const nextItem: FmsEntry = {
          id: `practice_fms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ...payload,
          createdBy: profile.uid,
        };
        setPracticeFmsEntries((prev) => {
          const updated = [...prev, nextItem];
          try {
            window.localStorage.setItem(
              `practice_fms_${activeTenantForPractice.id}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore
          }
          return updated;
        });
        return;
      }
      await createFmsEntry(profile.uid, payload);
      const fresh = await listFmsEntries(effectiveTenantId, profile.role === 'amtswehrfuehrer');
      setFmsEntries(fresh);
    },
    [profile, practiceMode, activeTenantForPractice.id, effectiveTenantId]
  );

  const handleUpdateFmsEntry = useCallback(
    async (
      id: string,
      patch: Partial<Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
    ) => {
      if (!profile) return;
      if (practiceMode) {
        setPracticeFmsEntries((prev) => {
          const updated = prev.map((e) => (e.id === id ? { ...e, ...patch } : e));
          try {
            window.localStorage.setItem(
              `practice_fms_${activeTenantForPractice.id}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore
          }
          return updated;
        });
        return;
      }
      await updateFmsEntry(id, patch);
      setFmsEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    },
    [profile, practiceMode, activeTenantForPractice.id]
  );

  const handleDeleteFmsEntry = useCallback(
    async (id: string) => {
      if (!profile) return;
      if (practiceMode) {
        setPracticeFmsEntries((prev) => {
          const updated = prev.filter((e) => e.id !== id);
          try {
            window.localStorage.setItem(
              `practice_fms_${activeTenantForPractice.id}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore
          }
          return updated;
        });
        return;
      }
      await deleteFmsEntry(id);
      setFmsEntries((prev) => prev.filter((e) => e.id !== id));
    },
    [profile, practiceMode, activeTenantForPractice.id]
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
  const visibleLeftNavGroups = LEFT_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || isAdmin),
  })).filter((group) => group.items.length > 0);
  const visibleRightOrgItems = RIGHT_ORG_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const isPrivateAdminPreview = isAdmin && activeTenant.status !== 'active';
  const effectiveIncidents = practiceMode && practiceSandbox ? practiceSandbox.incidents : incidents;
  const effectiveMarkers = practiceMode && practiceSandbox ? practiceSandbox.markers : markers;
  const effectiveDrawings = practiceMode && practiceSandbox ? practiceSandbox.drawings : drawings;
  const effectivePlans = practiceMode && practiceSandbox ? practiceSandbox.commandPlans : commandPlans;
  const effectiveOrders = practiceMode && practiceSandbox ? practiceSandbox.commandOrders : commandOrders;
  const effectiveStructures =
    practiceMode && practiceSandbox ? practiceSandbox.commandStructures : commandStructures;
  const effectiveChatMessages =
    practiceMode && practiceSandbox ? practiceSandbox.chatMessages : chatMessages;
  const effectiveScbaLogs = practiceMode ? practiceScbaLogs : scbaLogs;
  const effectiveFmsEntries = practiceMode ? practiceFmsEntries : fmsEntries;
  const unreadChatCount = Math.max(0, effectiveChatMessages.length - lastReadChatCount);

  // Dedicated 2nd-Monitor Pop-Out Mode (?popout=map | manvMap | monitor)
  if (initialPopout.mode === 'monitor') {
    return (
      <ElwMonitorView
        currentUser={profile}
        activeTenant={activeTenant}
        workMode={workMode}
        activeBrigadeId={effectiveBrigadeId}
        incidents={effectiveIncidents}
        markers={effectiveMarkers}
        drawings={effectiveDrawings}
        vehicles={mergedVehicles}
        commandStructures={effectiveStructures}
        chatMessages={effectiveChatMessages}
        onRefresh={refreshOperationalData}
        practiceMode={practiceMode}
        practiceHandlers={practiceMapHandlers}
        onOptimisticMoveMarker={handleOptimisticMoveMarker}
        onBroadcastSync={handleBroadcastTacticalSync}
        standalone={true}
      />
    );
  }

  if (initialPopout.mode === 'fueski') {
    return (
      <div className="min-h-screen bg-[#050914] text-slate-100 flex flex-col">
        {practiceMode && (
          <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-bold text-center">
            ÜBUNGSMODUS AKTIV · Isolierter Dienstabend-Bereich (keine Änderungen an echten Einsatzdaten)
          </div>
        )}
        <div className="flex-1 p-4 sm:p-5 max-w-[1800px] w-full mx-auto">
          <FueSkiDiagram
            activeTenant={activeTenant}
            activeBrigadeId={effectiveBrigadeId}
            workMode={workMode}
            selectedIncidentId={standaloneFueskiIncidentId}
            onSelectIncident={setStandaloneFueskiIncidentId}
            incidents={effectiveIncidents}
            entries={effectiveFmsEntries}
            vehicles={mergedVehicles}
            practiceMode={practiceMode}
            standaloneMode={true}
            onCreateEntry={handleCreateFmsEntry}
            onUpdateEntry={handleUpdateFmsEntry}
            onDeleteEntry={handleDeleteFmsEntry}
          />
        </div>
      </div>
    );
  }

  if (initialPopout.mode === 'map' || initialPopout.mode === 'manvMap') {
    const isManvPopout = initialPopout.mode === 'manvMap';
    return (
      <div className="min-h-screen bg-[#050914] text-slate-100 flex flex-col">
        {practiceMode && (
          <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-bold text-center">
            ÜBUNGSMODUS AKTIV · Isolierter Dienstabend-Bereich (keine Änderungen an echten Einsatzdaten)
          </div>
        )}
        <div className="flex-1 p-4 max-w-[1800px] w-full mx-auto">
          <TacticalMapView
            key={`standalone-${initialPopout.mode}`}
            mapVariant={isManvPopout ? 'manv' : 'standard'}
            currentUser={profile}
            activeTenant={activeTenant}
            workMode={workMode}
            activeBrigadeId={effectiveBrigadeId}
            markers={effectiveMarkers}
            drawings={effectiveDrawings}
            incidents={effectiveIncidents}
            vehicles={mergedVehicles}
            commandStructures={effectiveStructures}
            focusTarget={mapFocusTarget}
            onRefresh={refreshOperationalData}
            practiceMode={practiceMode}
            practiceHandlers={practiceMapHandlers}
            standaloneMode={true}
            onOptimisticMoveMarker={handleOptimisticMoveMarker}
            onBroadcastSync={handleBroadcastTacticalSync}
            onOpenHandoverBriefing={(incId) => {
              setHandoverIncidentId(incId);
              setHandoverOpen(true);
            }}
          />
        </div>
        <HandoverBriefingModal
          open={handoverOpen}
          onClose={() => setHandoverOpen(false)}
          activeTenant={activeTenant}
          incidents={effectiveIncidents}
          vehicles={mergedVehicles}
          markers={effectiveMarkers}
          commandPlans={effectivePlans}
          commandStructures={effectiveStructures}
          commandOrders={effectiveOrders}
          chatMessages={effectiveChatMessages}
          practiceMode={practiceMode}
          initialIncidentId={handoverIncidentId}
        />
      </div>
    );
  }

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

      {/* Grouped Left Primary Navigation (Einsatz & Karten) */}
      <nav aria-label="Hauptnavigation links" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {visibleLeftNavGroups.map((group) => (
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

  const handleOpenMapWithTool = (tool: 'measure' | 'replay') => {
    setFloatingMapVariant(null);
    setActiveSection('map');
    setMapAutoOpenTool({ tool, nonce: Date.now() });
    setMobileRightNavOpen(false);
    setMobileNavOpen(false);
  };

  const rightSidebarContent = (
    <div className="flex flex-col h-full bg-[#070d1d] text-slate-100 border-l border-slate-800/90">
      {/* Right Taskbar Header */}
      <div className="px-4 py-4 border-b border-slate-800/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0d1730] border border-slate-700 text-sky-400 flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold tracking-tight text-white truncate">
              Werkzeuge &amp; Taktik
            </div>
            <div className="text-[11px] text-slate-400 truncate">Direktzugriff im Einsatz</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileRightNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Werkzeugleiste schließen"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Right Navigation: Wasser & Atemschutz, Führung & Anzeige, Dienstabend & Organisation */}
      <nav
        aria-label="Werkzeug- und Organisationsleiste rechts"
        className="flex-1 px-3 py-4 space-y-5 overflow-y-auto"
      >
        {/* Group 1: Wasser & Atemschutz */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
            Wasser &amp; Atemschutz
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveSection('waterCalc');
              setMobileRightNavOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'waterCalc'
                ? 'bg-blue-600 text-white font-semibold'
                : 'text-slate-200 hover:bg-[#111b33] hover:text-white'
            }`}
          >
            <Ruler
              className={`w-4 h-4 shrink-0 ${
                activeSection === 'waterCalc' ? 'text-white' : 'text-sky-400'
              }`}
            />
            <span className="truncate">Wasser- &amp; Förderrechner</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenMapWithTool('measure')}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-sky-200 bg-[#0b1224] border border-sky-500/30 hover:bg-[#111c36] rounded-lg transition-colors whitespace-nowrap"
          >
            <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">Strecke auf Karte messen</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('asue');
              setMobileRightNavOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'asue'
                ? 'bg-yellow-400 text-slate-950 font-bold'
                : 'text-yellow-200 bg-yellow-400/10 border border-yellow-400/30 hover:bg-yellow-400/20'
            }`}
          >
            <Gauge
              className={`w-4 h-4 shrink-0 ${
                activeSection === 'asue' ? 'text-slate-950' : 'text-yellow-400'
              }`}
            />
            <span className="truncate">Atemschutztafel (FwDV 7)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('asueArchive');
              setMobileRightNavOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'asueArchive'
                ? 'bg-blue-600 text-white font-semibold'
                : 'text-slate-200 hover:bg-[#111b33] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FolderArchive
                className={`w-4 h-4 shrink-0 ${
                  activeSection === 'asueArchive' ? 'text-white' : 'text-amber-400'
                }`}
              />
              <span className="truncate">Atemschutzablage (Fox.112)</span>
            </span>
            {effectiveScbaLogs.length > 0 && (
              <span
                className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                  activeSection === 'asueArchive' ? 'text-white' : 'text-amber-300'
                }`}
              >
                {effectiveScbaLogs.length}
              </span>
            )}
          </button>
        </div>

        {/* Group 2: Führung & Anzeige */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
            Führung &amp; Anzeige
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveSection('fmsLro');
              setMobileRightNavOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeSection === 'fmsLro'
                ? 'bg-blue-600 text-white font-semibold'
                : 'text-slate-200 hover:bg-[#111b33] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FolderKanban
                className={`w-4 h-4 shrink-0 ${
                  activeSection === 'fmsLro' ? 'text-white' : 'text-sky-400'
                }`}
              />
              <span className="truncate">Führungsmittel (FMS LRO)</span>
            </span>
            {effectiveFmsEntries.length > 0 && (
              <span
                className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                  activeSection === 'fmsLro' ? 'text-white' : 'text-sky-300'
                }`}
              >
                {effectiveFmsEntries.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileRightNavOpen(false);
              setHandoverIncidentId(undefined);
              setHandoverOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-[#111b33] hover:text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <ClipboardList className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Übergabe-Briefing (60s)</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenMapWithTool('replay')}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-[#111b33] hover:text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <History className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">Lage-Zeitleiste (Replay)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileRightNavOpen(false);
              setElwMonitorOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-[#111b33] hover:text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <Monitor className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">ELW- / Gerätehaus-Monitor</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileRightNavOpen(false);
              setFloatingMapVariant((prev) => (prev ? null : 'standard'));
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              floatingMapVariant
                ? 'bg-blue-600/20 border border-blue-500/50 text-sky-200'
                : 'text-slate-200 hover:bg-[#111b33] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <PictureInPicture2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">Lagekarte Extra-Fenster</span>
            </span>
            {floatingMapVariant && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white shrink-0">
                AN
              </span>
            )}
          </button>
        </div>

        {/* Group 3: Dienstabend (Übungsmodus) */}
        <div className="space-y-1.5">
          <div className="px-3 pb-0.5 text-[11px] font-semibold text-slate-500">
            Dienstabend &amp; Übung
          </div>
          <button
            type="button"
            onClick={() => {
              setPracticeMode((p) => !p);
              setMobileRightNavOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors text-left ${
              practiceMode
                ? 'bg-amber-500/20 border-amber-400/80 text-amber-200'
                : 'bg-[#0b1224] border-slate-800 hover:border-slate-700 hover:bg-[#111b33] text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FlaskConical
                className={`w-4 h-4 shrink-0 ${practiceMode ? 'text-amber-300' : 'text-slate-400'}`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {practiceMode ? 'Übungsmodus aktiv' : 'Übungsmodus'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {practiceMode ? 'Isoliert · Kein Echtbetrieb' : 'Dienstabend sicher testen'}
                </div>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                practiceMode ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {practiceMode ? 'AN' : 'AUS'}
            </span>
          </button>

          {practiceMode && (
            <button
              type="button"
              onClick={() => {
                handleResetPracticeScenario();
                setMobileRightNavOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-200 bg-[#0b1224] border border-amber-500/40 hover:bg-amber-500/15 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Übung zurücksetzen
            </button>
          )}
        </div>

        {/* Group 4: Organisation & Team */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
            Organisation &amp; Team
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileRightNavOpen(false);
              setChatDrawerOpen(false);
              setPresenceDrawerOpen(true);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              presenceDrawerOpen
                ? 'bg-blue-600/20 text-white'
                : 'text-slate-300 hover:bg-[#111b33] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 ml-0.5"
                aria-hidden="true"
              />
              <span className="truncate">Kameraden</span>
            </span>
            <span className="font-mono-tabular text-[11px] font-semibold text-emerald-400 shrink-0">
              {onlineMembersCount}/{mergedPresence.length}
            </span>
          </button>

          {visibleRightOrgItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileRightNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-[#111b33] hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );

  const buildFallbackExportPayload = (incidentId?: string): TacticalFallbackExportPayload => {
    const targetIncident = incidentId
      ? effectiveIncidents.find((i) => i.id === incidentId) || null
      : null;
    const scopedMarkers = targetIncident
      ? effectiveMarkers.filter((m) => m.incidentId === targetIncident.id || !m.incidentId)
      : effectiveMarkers;
    const scopedDrawings = targetIncident
      ? effectiveDrawings.filter((d) => d.incidentId === targetIncident.id || !d.incidentId)
      : effectiveDrawings;
    const scopedPlan = targetIncident
      ? effectivePlans.find((p) => p.incidentId === targetIncident.id) || null
      : effectivePlans[0] || null;
    const scopedStructures = targetIncident
      ? effectiveStructures.filter((s) => s.incidentId === targetIncident.id)
      : effectiveStructures;
    const scopedOrders = targetIncident
      ? effectiveOrders.filter((o) => o.incidentId === targetIncident.id)
      : effectiveOrders;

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
    setPrintMode('analog');
    setPrintIncidentId(incidentId);
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const handlePrintHandover = (incidentId?: string) => {
    setPrintMode('handover');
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
        {/* Desktop Left Taskbar (Einsatz & Karten) */}
        <aside className="hidden lg:block w-[224px] xl:w-[240px] shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Left Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-[265px] max-w-[85vw] h-full">{sidebarContent}</div>
            <div
              className="flex-1 bg-black/70"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          </div>
        )}

        {/* Mobile Right Tools Drawer */}
        {mobileRightNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
            <div
              className="flex-1 bg-black/70"
              onClick={() => setMobileRightNavOpen(false)}
              aria-hidden="true"
            />
            <div className="w-[265px] max-w-[85vw] h-full">{rightSidebarContent}</div>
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
                  setHandoverIncidentId(undefined);
                  setHandoverOpen(true);
                }}
                title="60-Sekunden-Übergabe-Briefing für Einsatzleitungswechsel öffnen"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-200 bg-[#0b1224] border border-amber-500/40 hover:bg-[#121d38] hover:border-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ClipboardList className="w-3.5 h-3.5 text-amber-400" />
                <span>Übergabe</span>
              </button>
              <button
                type="button"
                onClick={() => setElwMonitorOpen(true)}
                title="ELW- / Gerätehaus-Monitor-Modus (Großbild-Lagetafel) im Vollbild öffnen"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-200 bg-[#0b1224] border border-emerald-500/40 hover:bg-[#121d38] hover:border-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                <span>Lagetafel</span>
              </button>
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
              <button
                type="button"
                onClick={() => setMobileRightNavOpen(true)}
                title="Rechte Werkzeugleiste öffnen"
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-sky-200 bg-[#0b1224] border border-sky-500/40 hover:bg-[#121d38] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Wrench className="w-3.5 h-3.5 text-sky-400" />
                <span>Werkzeuge</span>
              </button>
            </div>
          </header>

          {/* Unmistakable Übungsmodus (Dienstabend) Banner */}
          {practiceMode && (
            <div className="bg-amber-500 text-slate-950 border-b border-amber-600 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-bold">
                <FlaskConical className="w-4 h-4 shrink-0" />
                <span>
                  ÜBUNGSMODUS (DIENSTABEND) AKTIV · Alle Änderungen bleiben lokal isoliert — echte
                  Einsatzdaten werden nicht verändert.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetPracticeScenario}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-100 bg-slate-950 hover:bg-slate-800 rounded-md whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Übung zurücksetzen
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeMode(false)}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-950 bg-amber-300 hover:bg-amber-200 rounded-md whitespace-nowrap"
                >
                  Übung beenden
                </button>
              </div>
            </div>
          )}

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
                incidents={effectiveIncidents}
                vehicles={mergedVehicles}
                markers={effectiveMarkers}
                drawings={effectiveDrawings}
                announcements={announcements}
                chatMessages={effectiveChatMessages}
                chatError={chatError}
                commandStructures={effectiveStructures}
                commandOrders={effectiveOrders}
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
                onOpenHandoverBriefing={(incId) => {
                  setHandoverIncidentId(incId);
                  setHandoverOpen(true);
                }}
                onOpenElwMonitor={() => setElwMonitorOpen(true)}
                practiceMode={practiceMode}
                chatPracticeHandlers={practiceChatHandlers}
              />
            )}

            {activeSection === 'fwdv100' && (
              <Fwdv100View
                currentUser={profile}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={effectiveBrigadeId}
                incidents={effectiveIncidents}
                vehicles={mergedVehicles}
                markers={effectiveMarkers}
                commandPlans={effectivePlans}
                commandOrders={effectiveOrders}
                commandStructures={effectiveStructures}
                loading={loadingData}
                practiceMode={practiceMode}
                practiceHandlers={practiceFwdvHandlers}
                onRefresh={refreshOperationalData}
                onPlaceStructureOnMap={handlePlaceStructureOnMap}
                onOpenIncidentOnMap={handleOpenIncidentOnMap}
                onExportFallbackPdf={handleExportFallbackPdf}
                onPrintFallback={handlePrintFallback}
              />
            )}

            {activeSection === 'waterCalc' && (
              <WaterCalculatorView
                currentUser={profile}
                activeTenant={activeTenant}
                incidents={effectiveIncidents}
                vehicles={mergedVehicles}
                markers={effectiveMarkers}
                practiceMode={practiceMode}
                onPracticeLogIncident={handlePracticeLogRegis}
                onRefresh={refreshOperationalData}
                onOpenMapMeasure={() => handleOpenMapWithTool('measure')}
                onOpenHydrants={() => setActiveSection('hydrants')}
                onOpenAsue={() => setActiveSection('asue')}
              />
            )}

            {activeSection === 'asue' && (
              <Regis300BoardView
                currentUser={profile}
                activeTenant={activeTenant}
                activeBrigadeId={effectiveBrigadeId}
                workMode={workMode}
                incidents={effectiveIncidents}
                practiceMode={practiceMode}
                onPracticeLogIncident={handlePracticeLogRegis}
                onArchiveTrupp={handleCreateScbaLog}
                onOpenArchive={() => setActiveSection('asueArchive')}
                onRefresh={refreshOperationalData}
                onOpenIncidentNote={handleOpenIncidentNote}
              />
            )}

            {activeSection === 'asueArchive' && (
              <ScbaArchiveView
                currentUser={profile}
                activeTenant={activeTenant}
                activeBrigadeId={effectiveBrigadeId}
                workMode={workMode}
                records={effectiveScbaLogs}
                incidents={effectiveIncidents}
                practiceMode={practiceMode}
                onCreateRecord={handleCreateScbaLog}
                onDeleteRecord={handleDeleteScbaLog}
                onOpenBoard={() => setActiveSection('asue')}
              />
            )}

            {activeSection === 'fmsLro' && (
              <FmsLroWorkspaceView
                currentUser={profile}
                activeTenant={activeTenant}
                activeBrigadeId={effectiveBrigadeId}
                workMode={workMode}
                entries={effectiveFmsEntries}
                incidents={effectiveIncidents}
                vehicles={mergedVehicles}
                practiceMode={practiceMode}
                onCreateEntry={handleCreateFmsEntry}
                onUpdateEntry={handleUpdateFmsEntry}
                onDeleteEntry={handleDeleteFmsEntry}
              />
            )}

            {activeSection === 'map' &&
              (floatingMapVariant === 'standard' ? (
                <div className="bg-[#0b1224] border border-blue-500/40 rounded-xl p-8 text-center space-y-3">
                  <PictureInPicture2 className="w-8 h-8 text-sky-400 mx-auto" />
                  <h2 className="text-base font-bold text-white">
                    Lagekarte ist im Extra-Fenster geöffnet
                  </h2>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Sie können das verschiebbare Lagekarten-Fenster frei positionieren und parallel
                    in der Atemschutztafel (FwDV 7), FwDV 100 oder den Einsatznotizen arbeiten.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFloatingMapVariant(null)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
                  >
                    Lagekarte wieder hier andocken
                  </button>
                </div>
              ) : (
                <TacticalMapView
                  key="standard-tactical-map"
                  mapVariant="standard"
                  currentUser={profile}
                  activeTenant={activeTenant}
                  workMode={workMode}
                  activeBrigadeId={effectiveBrigadeId}
                  markers={effectiveMarkers}
                  drawings={effectiveDrawings}
                  incidents={effectiveIncidents}
                  vehicles={mergedVehicles}
                  commandStructures={effectiveStructures}
                  focusTarget={mapFocusTarget}
                  pendingVehicleToPlace={pendingVehicleToPlace}
                  onConsumePendingVehicle={() => setPendingVehicleToPlace(null)}
                  pendingStructureToPlace={pendingStructureToPlace}
                  onConsumePendingStructure={() => setPendingStructureToPlace(null)}
                  onRefresh={refreshOperationalData}
                  onOpenIncidentNote={handleOpenIncidentNote}
                  onExportFallbackPdf={handleExportFallbackPdf}
                  onPrintFallback={handlePrintFallback}
                  practiceMode={practiceMode}
                  practiceHandlers={practiceMapHandlers}
                  onDetachToWindow={() => {
                    setFloatingMapVariant('standard');
                    setActiveSection('asue');
                  }}
                  onOpenElwMonitor={() => setElwMonitorOpen(true)}
                  onOpenHandoverBriefing={(incId) => {
                    setHandoverIncidentId(incId);
                    setHandoverOpen(true);
                  }}
                  onOpenRegis300={() => setActiveSection('asue')}
                  onOptimisticMoveMarker={handleOptimisticMoveMarker}
                  onBroadcastSync={handleBroadcastTacticalSync}
                  autoOpenTool={mapAutoOpenTool}
                  onConsumeAutoOpenTool={() => setMapAutoOpenTool(null)}
                />
              ))}

            {activeSection === 'manvMap' &&
              (floatingMapVariant === 'manv' ? (
                <div className="bg-[#0b1224] border border-blue-500/40 rounded-xl p-8 text-center space-y-3">
                  <PictureInPicture2 className="w-8 h-8 text-rose-400 mx-auto" />
                  <h2 className="text-base font-bold text-white">
                    MANV-Lagekarte ist im Extra-Fenster geöffnet
                  </h2>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Verschieben Sie das Fenster beliebig über andere Bereiche oder docken Sie die
                    MANV-Lagekarte wieder hier an.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFloatingMapVariant(null)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
                  >
                    MANV-Lagekarte wieder hier andocken
                  </button>
                </div>
              ) : (
                <TacticalMapView
                  key="manv-tactical-map"
                  mapVariant="manv"
                  currentUser={profile}
                  activeTenant={activeTenant}
                  workMode={workMode}
                  activeBrigadeId={effectiveBrigadeId}
                  markers={effectiveMarkers}
                  drawings={effectiveDrawings}
                  incidents={effectiveIncidents}
                  vehicles={mergedVehicles}
                  commandStructures={effectiveStructures}
                  focusTarget={mapFocusTarget}
                  pendingVehicleToPlace={pendingVehicleToPlace}
                  onConsumePendingVehicle={() => setPendingVehicleToPlace(null)}
                  pendingStructureToPlace={pendingStructureToPlace}
                  onConsumePendingStructure={() => setPendingStructureToPlace(null)}
                  onRefresh={refreshOperationalData}
                  onOpenIncidentNote={handleOpenIncidentNote}
                  onExportFallbackPdf={handleExportFallbackPdf}
                  onPrintFallback={handlePrintFallback}
                  practiceMode={practiceMode}
                  practiceHandlers={practiceMapHandlers}
                  onDetachToWindow={() => {
                    setFloatingMapVariant('manv');
                    setActiveSection('fwdv100');
                  }}
                  onOpenElwMonitor={() => setElwMonitorOpen(true)}
                  onOpenHandoverBriefing={(incId) => {
                    setHandoverIncidentId(incId);
                    setHandoverOpen(true);
                  }}
                  onOpenRegis300={() => setActiveSection('asue')}
                  onOptimisticMoveMarker={handleOptimisticMoveMarker}
                  onBroadcastSync={handleBroadcastTacticalSync}
                />
              ))}

            {activeSection === 'chat' && (
              <LiveChatPanel
                currentUser={profile}
                activeTenant={activeTenant}
                incidents={effectiveIncidents}
                messages={effectiveChatMessages}
                chatError={chatError}
                variant="full"
                onlineCount={onlineMembersCount}
                practiceMode={practiceMode}
                practiceHandlers={practiceChatHandlers}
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
                incidents={effectiveIncidents}
                vehicles={mergedVehicles}
                markers={effectiveMarkers}
                drawings={effectiveDrawings}
                loading={loadingData}
                practiceMode={practiceMode}
                practiceHandlers={practiceIncidentsHandlers}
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
                markers={effectiveMarkers}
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
                allTenants={allTenants}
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

        {/* Desktop Right Taskbar (Werkzeuge, Taktik & Organisation) */}
        <aside className="hidden lg:block w-[224px] xl:w-[240px] shrink-0 sticky top-0 h-screen">
          {rightSidebarContent}
        </aside>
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
              incidents={effectiveIncidents}
              messages={effectiveChatMessages}
              chatError={chatError}
              variant="drawer"
              onlineCount={onlineMembersCount}
              practiceMode={practiceMode}
              practiceHandlers={practiceChatHandlers}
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

      {/* Freely Draggable & Resizable Floating Map Window */}
      {floatingMapVariant && (
        <FloatingMapWindow
          title={
            floatingMapVariant === 'manv'
              ? `MANV-Lagekarte · ${activeTenant.shortName}`
              : `Lagekarte · ${activeTenant.shortName}`
          }
          subtitle="Frei verschiebbares Extra-Fenster · Live gekoppelt"
          secondMonitorHref={`?popout=${
            floatingMapVariant === 'manv' ? 'manvMap' : 'map'
          }&tenant=${encodeURIComponent(activeTenant.id)}${practiceMode ? '&practice=1' : ''}`}
          onDockBack={() => {
            const targetSection = floatingMapVariant === 'manv' ? 'manvMap' : 'map';
            setFloatingMapVariant(null);
            setActiveSection(targetSection);
          }}
          onClose={() => setFloatingMapVariant(null)}
        >
          <TacticalMapView
            key={`floating-${floatingMapVariant}`}
            mapVariant={floatingMapVariant}
            currentUser={profile}
            activeTenant={activeTenant}
            workMode={workMode}
            activeBrigadeId={effectiveBrigadeId}
            markers={effectiveMarkers}
            drawings={effectiveDrawings}
            incidents={effectiveIncidents}
            vehicles={mergedVehicles}
            commandStructures={effectiveStructures}
            focusTarget={mapFocusTarget}
            pendingVehicleToPlace={pendingVehicleToPlace}
            onConsumePendingVehicle={() => setPendingVehicleToPlace(null)}
            pendingStructureToPlace={pendingStructureToPlace}
            onConsumePendingStructure={() => setPendingStructureToPlace(null)}
            onRefresh={refreshOperationalData}
            onOpenIncidentNote={handleOpenIncidentNote}
            onExportFallbackPdf={handleExportFallbackPdf}
            onPrintFallback={handlePrintFallback}
            practiceMode={practiceMode}
            practiceHandlers={practiceMapHandlers}
            floatingMode={true}
            onOptimisticMoveMarker={handleOptimisticMoveMarker}
            onBroadcastSync={handleBroadcastTacticalSync}
            onOpenHandoverBriefing={(incId) => {
              setHandoverIncidentId(incId);
              setHandoverOpen(true);
            }}
          />
        </FloatingMapWindow>
      )}

      {/* 60-Sekunden-Übergabe-Briefing Modal */}
      <HandoverBriefingModal
        open={handoverOpen}
        onClose={() => setHandoverOpen(false)}
        activeTenant={activeTenant}
        incidents={effectiveIncidents}
        vehicles={mergedVehicles}
        markers={effectiveMarkers}
        commandPlans={effectivePlans}
        commandStructures={effectiveStructures}
        commandOrders={effectiveOrders}
        chatMessages={effectiveChatMessages}
        practiceMode={practiceMode}
        initialIncidentId={handoverIncidentId}
        onPrintBriefing={handlePrintHandover}
      />

      {/* Full-Screen ELW- / Gerätehaus-Monitor Overlay (interaktive Lagekartenführung + Live-Sync) */}
      {elwMonitorOpen && (
        <ElwMonitorView
          currentUser={profile}
          activeTenant={activeTenant}
          workMode={workMode}
          activeBrigadeId={effectiveBrigadeId}
          incidents={effectiveIncidents}
          markers={effectiveMarkers}
          drawings={effectiveDrawings}
          vehicles={mergedVehicles}
          commandStructures={effectiveStructures}
          chatMessages={effectiveChatMessages}
          onRefresh={refreshOperationalData}
          practiceMode={practiceMode}
          practiceHandlers={practiceMapHandlers}
          onOptimisticMoveMarker={handleOptimisticMoveMarker}
          onBroadcastSync={handleBroadcastTacticalSync}
          onOpenHandoverBriefing={(incId) => {
            setElwMonitorOpen(false);
            setHandoverIncidentId(incId);
            setHandoverOpen(true);
          }}
          onOpenRegis300={() => {
            setElwMonitorOpen(false);
            setActiveSection('asue');
          }}
          onClose={() => setElwMonitorOpen(false)}
        />
      )}
    </div>

    {/* Dedicated Print Sheets (Analog Fallback OR 60-Sekunden-Übergabe-Briefing) */}
    {printMode === 'handover' ? (
      <HandoverPrintSheet
        activeTenant={printPayload.tenant}
        incident={printPayload.incident}
        vehicles={printPayload.vehicles}
        markers={printPayload.markers}
        commandPlan={printPayload.commandPlan}
        commandStructures={printPayload.commandStructures}
        commandOrders={printPayload.commandOrders}
        chatMessages={effectiveChatMessages}
        practiceMode={practiceMode}
      />
    ) : (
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
    )}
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
