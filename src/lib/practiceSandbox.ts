// Isolated Übungsmodus (Dienstabend-Sandbox) in localStorage per tenant.
// Zero writes to live Firestore production data; instant 1-click reset.

import {
  BrigadeId,
  ChatMessage,
  CommandOrder,
  CommandPlan,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  TacticalMarker,
  TenantConfig,
  UserProfile,
} from '../types';

export interface PracticeSandboxData {
  incidents: IncidentReport[];
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  commandPlans: CommandPlan[];
  commandOrders: CommandOrder[];
  commandStructures: CommandStructureItem[];
  chatMessages: ChatMessage[];
  updatedAtMs: number;
}

const PRACTICE_BC_NAME = 'einsatzfuehrung_practice_sync';

export function getPracticeStorageKey(tenantId: string): string {
  return `einsatzfuehrung_practice_sandbox_${tenantId}`;
}

function nowLocalIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function createPracticeScenario(
  tenant: TenantConfig,
  currentUser: UserProfile
): PracticeSandboxData {
  const baseLat = tenant.centerLat;
  const baseLng = tenant.centerLng;
  const muni = tenant.municipalities[0] || tenant.seat;
  const brigadeId: BrigadeId = currentUser.brigadeId || 'staebelow';
  const incId = `practice_inc_${tenant.id}_1`;
  const planId = `practice_plan_${tenant.id}_1`;
  const nowMs = Date.now();
  const t0 = nowMs - 14 * 60_000;
  const t1 = nowMs - 11 * 60_000;
  const t2 = nowMs - 8 * 60_000;
  const t3 = nowMs - 5 * 60_000;
  const t4 = nowMs - 2 * 60_000;

  const incident: IncidentReport = {
    id: incId,
    incidentNumber: `ÜBG-${new Date().getFullYear()}-001`,
    keyword: 'B3 – Gebäudebrand mit Menschenrettung',
    title: `Übung: Scheunen- & Werkstattbrand ${muni} (2 vermisste Personen)`,
    location: `Gewerbeweg 12, ${muni} (${tenant.name})`,
    municipality: muni,
    corridorTag: 'Ortslage / Gewerbe',
    brigadeId,
    scope: 'amt',
    tenantId: tenant.id,
    sharedTenantIds: [],
    status: 'aktiv',
    alarmTime: nowLocalIso(),
    endTime: '',
    commander: `${currentUser.displayName} (Übungs-EL)`,
    personnelCount: 28,
    involvedVehicles: ['HLF 20 (Übung)', 'LF 10 (Übung)', 'DLK 23/12 (Übung)', 'ELW 1 (Übung)'],
    involvedBrigades: [muni],
    summary:
      `[ÜBUNG] Lageeinspielung gestartet: Starke Rauchentwicklung aus Werkstattgebäude in ${muni}. 2 Personen vermisst, Ausbreitungsgefahr auf angrenzendes Wohngebäude. Wasserversorgung über Unterflurhydrant (DN 100) und offenen Löschteich ca. 280 m südöstlich aufzubauen.`,
    lat: Number(baseLat.toFixed(6)),
    lng: Number(baseLng.toFixed(6)),
    createdBy: currentUser.uid,
    createdAt: { seconds: Math.floor(t0 / 1000) },
  };

  const markers: TacticalMarker[] = [
    {
      id: `practice_m_${tenant.id}_1`,
      symbolType: 'BRAND',
      category: 'gefahren',
      label: 'Brandobjekt Werkstatt',
      callSign: '',
      notes: 'Übungsobjekt: Vollbrand Werkstatt, 2 Personen vermisst',
      lat: Number((baseLat + 0.0006).toFixed(6)),
      lng: Number((baseLng + 0.0004).toFixed(6)),
      rotation: 0,
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      incidentId: incId,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t0 / 1000) },
    },
    {
      id: `practice_m_${tenant.id}_2`,
      symbolType: 'EL',
      category: 'fuehrung',
      label: 'ELW 1 · Einsatzleitung',
      callSign: 'ELW 1 (Übung)',
      notes: 'Standort Einsatzleitung außerhalb Rauchbereich',
      lat: Number((baseLat - 0.0009).toFixed(6)),
      lng: Number((baseLng - 0.0012).toFixed(6)),
      rotation: 0,
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      incidentId: incId,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t1 / 1000) },
    },
    {
      id: `practice_m_${tenant.id}_3`,
      symbolType: 'LF',
      category: 'einheiten',
      label: 'HLF 20 · Menschenrettung',
      callSign: 'HLF 20 (Übung)',
      notes: '1. Angriffstrupp unter PA im Innenangriff',
      lat: Number((baseLat + 0.0001).toFixed(6)),
      lng: Number((baseLng - 0.0005).toFixed(6)),
      rotation: 0,
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      incidentId: incId,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t2 / 1000) },
    },
    {
      id: `practice_m_${tenant.id}_4`,
      symbolType: 'UH',
      category: 'wasser',
      label: 'Unterflurhydrant DN 100',
      callSign: 'UFH-12',
      notes: 'Wasserentnahmestelle für HLF 20',
      lat: Number((baseLat - 0.0011).toFixed(6)),
      lng: Number((baseLng + 0.0018).toFixed(6)),
      rotation: 0,
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      incidentId: incId,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t3 / 1000) },
    },
    {
      id: `practice_m_${tenant.id}_5`,
      symbolType: 'ASUE',
      category: 'fuehrung',
      label: 'Atemschutzsammelplatz',
      callSign: 'ASÜ-1',
      notes: 'Überwachung über ASÜ-Tafel (FwDV 7) · Sicherheitstrupp bereit',
      lat: Number((baseLat - 0.0004).toFixed(6)),
      lng: Number((baseLng - 0.0009).toFixed(6)),
      rotation: 0,
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      incidentId: incId,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t4 / 1000) },
    },
  ];

  const drawings: MapDrawing[] = [
    {
      id: `practice_d_${tenant.id}_1`,
      points: [
        { lat: Number((baseLat - 0.0011).toFixed(6)), lng: Number((baseLng + 0.0018).toFixed(6)) },
        { lat: Number((baseLat - 0.0005).toFixed(6)), lng: Number((baseLng + 0.0006).toFixed(6)) },
        { lat: Number((baseLat + 0.0001).toFixed(6)), lng: Number((baseLng - 0.0005).toFixed(6)) },
      ],
      color: '#3b82f6',
      strokeWeight: 5,
      label: 'Blau (B-Förderleitung)',
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      incidentId: incId,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t3 / 1000) },
    },
  ];

  const commandPlans: CommandPlan[] = [
    {
      id: planId,
      incidentId: incId,
      title: `Übungs-Führungsplan · ${muni}`,
      fuehrungsstufe: 'B',
      einsatzleiter: `${currentUser.displayName} (Übung)`,
      fuehrungsassistent: 'Führungsassistent ELW',
      s1Personal: '',
      s2Lage: 'Lagekartenführer',
      s3Einsatz: '',
      s4Versorgung: '',
      s5Presse: '',
      s6Iuk: 'Funker ELW',
      currentPhase: 'befehlsgebung',
      lageSchaden: 'Werkstattgebäude im Vollbrand, 2 Personen im linken Hallenteil vermisst.',
      lageGefahren: ['atemgifte', 'ausbreitung', 'explosion', 'einsturz'],
      lageKraefte: 'HLF 20, LF 10, DLK 23/12, ELW 1 (Übungsansatz)',
      lageUmfeld: 'Wind aus West, Rauch zieht Richtung Gewerbegebiet, Zufahrt über Gewerbeweg frei.',
      beurteilungEntwicklung: 'Ohne Riegelstellung droht Brandüberschlag auf Wohnhaus Ost innerhalb von 10 Min.',
      beurteilungOptionen: 'Parallele Menschenrettung unter PA + Riegelstellung über B-Rohr / DLK.',
      entschlussZiel: 'Menschenrettung beider Vermissten, Riegelstellung Ost, Aufbau stabiler Wasserversorgung.',
      entschlussMassnahmen: 'EA 1 Menschenrettung & Innenangriff, EA 2 Wasserversorgung & Riegelstellung.',
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t1 / 1000) },
    },
  ];

  const commandStructures: CommandStructureItem[] = [
    {
      id: `practice_st_${tenant.id}_1`,
      incidentId: incId,
      kind: 'abschnitt',
      code: 'EA 1',
      name: 'Menschenrettung & Innenangriff',
      parentId: '',
      leader: 'GF HLF 20',
      radioChannel: 'TMO 312 / DMO 310',
      location: 'Werkstatt Westzugang',
      mission: 'Personensuche und Brandbekämpfung unter PA mit 2 C-Rohren',
      priority: 'hoch',
      status: 'aktiv',
      strength: '1/8',
      capacity: 0,
      assignedVehicles: ['HLF 20 (Übung)'],
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t2 / 1000) },
    },
    {
      id: `practice_st_${tenant.id}_2`,
      incidentId: incId,
      kind: 'abschnitt',
      code: 'EA 2',
      name: 'Wasserversorgung & Riegelstellung',
      parentId: '',
      leader: 'GF LF 10',
      radioChannel: 'DMO 311',
      location: 'Ostseite / Hydrant Gewerbeweg',
      mission: 'Riegelstellung zum Wohnhaus und Förderleitung vom Unterflurhydranten',
      priority: 'hoch',
      status: 'aktiv',
      strength: '1/8',
      capacity: 0,
      assignedVehicles: ['LF 10 (Übung)'],
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t3 / 1000) },
    },
  ];

  const commandOrders: CommandOrder[] = [
    {
      id: `practice_ord_${tenant.id}_1`,
      planId,
      incidentId: incId,
      einheit: 'HLF 20 · Angriffstrupp',
      auftrag: 'Menschenrettung 2 vermisste Personen & Brandbekämpfung',
      mittel: '1. C-Rohr, Wärmebildkamera, Fluchthaube, PA (ASÜ-Tafel)',
      ziel: 'Werkstatt linker Hallenteil',
      weg: 'Über Rolltor West, linke Wand entlang',
      status: 'in_ausfuehrung',
      feedback: 'Trupp im Objekt, Nullsicht, 260 bar gemeldet',
      issuedAt: 'Übung T+04',
      issuedBy: currentUser.displayName,
      brigadeId,
      scope: 'amt',
      tenantId: tenant.id,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t2 / 1000) },
    },
  ];

  const chatMessages: ChatMessage[] = [
    {
      id: `practice_chat_${tenant.id}_1`,
      channel: 'fuehrung',
      priority: 'normal',
      text: '[ÜBUNG] Dienstabend-Szenario geladen. Alle Änderungen hier bleiben vollständig getrennt vom Echtbetrieb.',
      senderName: 'Übungsleitung',
      senderRole: 'Übungsmodus',
      incidentId: incId,
      tenantId: tenant.id,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t0 / 1000) },
    },
    {
      id: `practice_chat_${tenant.id}_2`,
      channel: 'dringend',
      priority: 'dringend',
      text: '[ÜBUNG · EA 1] Angriffstrupp meldet erste Person aufgefunden – Rettung über Westzugang eingeleitet.',
      senderName: 'GF HLF 20 (Übung)',
      senderRole: 'Abschnittsleiter',
      incidentId: incId,
      tenantId: tenant.id,
      createdBy: currentUser.uid,
      createdAt: { seconds: Math.floor(t4 / 1000) },
    },
  ];

  return {
    incidents: [incident],
    markers,
    drawings,
    commandPlans,
    commandOrders,
    commandStructures,
    chatMessages,
    updatedAtMs: nowMs,
  };
}

export function loadPracticeSandbox(
  tenant: TenantConfig,
  currentUser: UserProfile
): PracticeSandboxData {
  try {
    const raw = window.localStorage.getItem(getPracticeStorageKey(tenant.id));
    if (raw) {
      const parsed = JSON.parse(raw) as PracticeSandboxData;
      if (parsed && Array.isArray(parsed.incidents) && Array.isArray(parsed.markers)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh scenario
  }
  const created = createPracticeScenario(tenant, currentUser);
  savePracticeSandbox(tenant.id, created);
  return created;
}

export function savePracticeSandbox(tenantId: string, data: PracticeSandboxData): void {
  const key = getPracticeStorageKey(tenantId);
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(PRACTICE_BC_NAME);
      bc.postMessage({ key, data });
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribePracticeSandbox(
  tenantId: string,
  onUpdate: (data: PracticeSandboxData) => void
): () => void {
  const key = getPracticeStorageKey(tenantId);
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === key && ev.newValue) {
      try {
        onUpdate(JSON.parse(ev.newValue) as PracticeSandboxData);
      } catch {
        // Ignore parse error
      }
    }
  };
  window.addEventListener('storage', onStorage);

  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(PRACTICE_BC_NAME);
      bc.onmessage = (ev: MessageEvent<{ key?: string; data?: PracticeSandboxData }>) => {
        if (ev.data?.key === key && ev.data.data) {
          onUpdate(ev.data.data);
        }
      };
    }
  } catch {
    bc = null;
  }

  return () => {
    window.removeEventListener('storage', onStorage);
    bc?.close();
  };
}
