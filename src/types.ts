export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type BrigadeId =
  | 'amt'
  | 'kritzmow'
  | 'elmenhorst'
  | 'lambrechtshagen'
  | 'papendorf'
  | 'poelchow'
  | 'staebelow'
  | 'ziesendorf';

export type LocalBrigadeId = Exclude<BrigadeId, 'amt'>;

export type WorkScope = 'amt' | 'brigade';

export type UserRole =
  | 'amtswehrfuehrer'
  | 'gemeindewehrfuehrer'
  | 'stv_gemeindewehrfuehrer'
  | 'ortswehrfuehrer'
  | 'stv_ortswehrfuehrer'
  | 'wehrfuehrer'
  | 'einsatzkraft';

export type UserStatus = 'active' | 'disabled';

export type FmsStatus = '1' | '2' | '3' | '4' | '6';

export type IncidentStatus = 'aktiv' | 'in_bearbeitung' | 'abgeschlossen';

export type TacticalCategory =
  | 'fuehrung'
  | 'einheiten'
  | 'gefahren'
  | 'wasser'
  | 'verkehr'
  | 'gebaeude'
  | 'zivilfahrzeuge'
  | 'infrastruktur';

export type ContactCategory = 'gemeinde' | 'wehrfuehrung' | 'infrastruktur' | 'ordnungsamt' | 'leitstelle';

export type AnnouncementCategory = 'einsatzinfo' | 'verkehr' | 'ausbildung' | 'amt' | 'warnung';

export type AnnouncementPriority = 'normal' | 'wichtig' | 'eilmeldung';

export type AppSection =
  | 'dashboard'
  | 'fwdv100'
  | 'map'
  | 'manvMap'
  | 'waterCalc'
  | 'asue'
  | 'asueArchive'
  | 'fmsLro'
  | 'chat'
  | 'incidents'
  | 'vehicles'
  | 'hazmat'
  | 'hydrants'
  | 'rescueSheets'
  | 'contacts'
  | 'users'
  | 'tenants';

export type TenantStatus = 'active' | 'prepared' | 'locked';

export type TenantType = 'amt' | 'stadt' | 'gemeinde';

export interface TenantConfig {
  id: string;
  name: string;
  shortName: string;
  type: TenantType;
  status: TenantStatus;
  publicOnLogin: boolean;
  seat: string;
  address: string;
  regionLabel: string;
  centerLat: number;
  centerLng: number;
  defaultZoom: number;
  radioPrefix: string;
  brigadeCount: number;
  municipalities: string[];
  keyRisks: string[];
  crestUrl: string;
  contactPerson: string;
  notes: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  rank: string;
  brigadeId: BrigadeId;
  tenantId?: string;
  departmentName?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateContact {
  uid: string;
  email: string;
  phone: string;
  updatedAt?: unknown;
}

export interface Vehicle {
  id: string;
  callSign: string;
  vehicleType: string;
  licensePlate: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  fmsStatus: FmsStatus;
  crewSize: string;
  waterLiters: number;
  foamLiters: number;
  equipment: string;
  notes: string;
  tenantId?: string;
  amtName?: string;
  municipality?: string;
  fireDepartment?: string;
  buildYear?: string;
  paCount?: number;
  imageUrl?: string;
  isCatalog?: boolean;
  deleted?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IncidentReport {
  id: string;
  incidentNumber: string;
  keyword: string;
  title: string;
  location: string;
  municipality: string;
  corridorTag: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  sharedTenantIds?: string[];
  status: IncidentStatus;
  alarmTime: string;
  endTime: string;
  commander: string;
  personnelCount: number;
  involvedVehicles: string[];
  involvedBrigades: string[];
  summary: string;
  lat: number;
  lng: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TacticalMarker {
  id: string;
  symbolType: string;
  category: TacticalCategory;
  label: string;
  callSign: string;
  notes: string;
  lat: number;
  lng: number;
  rotation: number;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  sharedTenantIds?: string[];
  incidentId: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DrawingColor =
  | '#ef4444'
  | '#3b82f6'
  | '#facc15'
  | '#22c55e'
  | '#f97316'
  | '#ffffff'
  | '#0f172a';

export interface DrawingPoint {
  lat: number;
  lng: number;
}

export interface MapDrawing {
  id: string;
  points: DrawingPoint[];
  color: DrawingColor;
  strokeWeight: number;
  label: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  sharedTenantIds?: string[];
  incidentId: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MunicipalContact {
  id: string;
  name: string;
  roleTitle: string;
  category: ContactCategory;
  municipality: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  phone: string;
  emergencyPhone: string;
  email: string;
  availability: string;
  notes: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  authorName: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BrigadeDefinition {
  id: BrigadeId;
  name: string;
  shortName: string;
  municipality: string;
  districts: string[];
  radioPrefix: string;
  stationAddress: string;
  lat: number;
  lng: number;
  keyRisks: string[];
}

export interface MapHotspot {
  id: string;
  label: string;
  description: string;
  lat: number;
  lng: number;
  zoom: number;
}

export interface SurroundingStation {
  id: string;
  name: string;
  shortName: string;
  address: string;
  municipality: string;
  stationType: 'BF' | 'FF';
  distanceKm: number;
  lat: number;
  lng: number;
}

export interface VehicleTypeGroup {
  group: string;
  types: string[];
}

export interface HazmatEntry {
  unNumber: string;
  adrCode: string;
  adrClass: string;
  classificationCode: string;
  packingGroup: string;
  name: string;
  aliases: string[];
  dangerLabels: string[];
  state: 'Gas' | 'Flüssig' | 'Fest' | 'Verflüssigtes Gas' | 'Batterie / Artikel';
  waterReaction:
    | 'Keine gefährliche Reaktion'
    | 'Wasserlöslich'
    | 'Schwimmt auf Wasser'
    | 'Vorsicht mit Wasser / Schaum bevorzugen'
    | 'Reagiert gefährlich mit Wasser (X)';
  isolationRadiusM: string;
  ppe: string;
  hazards: string[];
  firefightingMeasures: string[];
  spillMeasures: string[];
  firstAid: string[];
  decontamination: string;
  eriReference: string;
}

export type HydrantCategory =
  | 'underground'
  | 'pillar'
  | 'wall'
  | 'dry'
  | 'hydrant_other'
  | 'water_tank'
  | 'suction_pond'
  | 'defibrillator';

export interface HydrantFeature {
  id: string;
  osmType: 'node' | 'way' | 'relation';
  osmId: number;
  lat: number;
  lng: number;
  category: HydrantCategory;
  municipalityId: string;
  symbolCode: string;
  title: string;
  diameter?: string;
  flowRate?: string;
  pressure?: string;
  volume?: string;
  position?: string;
  ref?: string;
  description?: string;
  operator?: string;
  rawTags: Record<string, string>;
}

export interface MunicipalityDistrictPoint {
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export interface MunicipalityMapConfig {
  id: LocalBrigadeId;
  name: string;
  brigadeName: string;
  stationAddress: string;
  stationLat: number;
  stationLng: number;
  centerLat: number;
  centerLng: number;
  previewZoom: number;
  detailZoom: number;
  bounds: [[number, number], [number, number]]; // [[south, west], [north, east]]
  districts: MunicipalityDistrictPoint[];
  waterNotes: string;
}

export interface BamSearchItem {
  dggId: string;
  name: string;
  unNumber: string;
  adrClass: string;
  packingGroup: string;
  casNumber: string;
  bamNumber: string;
}

export interface BamSearchResponse {
  query: string;
  mode: 'all' | 'dglist';
  allCount: number;
  dglistCount: number;
  results: BamSearchItem[];
  sourceUrl: string;
  fromCache?: boolean;
}

export interface BamDangerLabelImage {
  url: string;
  caption: string;
}

export interface BamSubstanceDetail {
  dggId: string;
  name: string;
  unNumber: string;
  adrCode: string;
  adrClass: string;
  adrClassDescription: string;
  classificationCode: string;
  classificationDescription: string;
  packingGroup: string;
  packingGroupDescription: string;
  casNumber: string;
  bamNumber: string;
  regulation: string;
  environmentallyHazardous: 'ja' | 'nein' | 'unbekannt';
  environmentallyHazardousText: string;
  tunnelRestrictionCode: string;
  tunnelRestrictionDescription: string;
  dangerLabels: string[];
  dangerLabelImages: BamDangerLabelImage[];
  specialProvisions: string[];
  sourceUrl: string;
  detailUrl: string;
  fromCache?: boolean;
}

export type RescueVehicleCategory = 'pkw' | 'ev_hybrid' | 'transporter' | 'wohnmobil';

export interface RescueSheetBrand {
  id: string;
  brand: string;
  country: string;
  categories: RescueVehicleCategory[];
  popularModels: string[];
  officialPortalUrl: string;
  portalLabel: string;
  hasQrStickers?: string;
  battery12vHint: string;
  hvDisconnectHint: string;
  extricationNotes: string[];
}

// =============================================================================
// FwDV 100 – Führungsvorgang, Gliederung (Abschnitte, BR, Schadenskonten) & Befehle
// =============================================================================
export type Fuehrungsstufe = 'A' | 'B' | 'C' | 'D';

export type FuehrungsPhase =
  | 'lagefeststellung'
  | 'beurteilung'
  | 'entschluss'
  | 'befehlsgebung'
  | 'kontrolle';

export type GefahrenMatrixKey =
  | 'atemgifte'
  | 'angstreaktion'
  | 'ausbreitung'
  | 'atomar'
  | 'chemisch'
  | 'erkrankung'
  | 'explosion'
  | 'einsturz'
  | 'elektrizitaet';

export type CommandStructureKind =
  | 'abschnitt'
  | 'unterabschnitt'
  | 'bereitstellungsraum'
  | 'schadenskonto';

export type CommandStructurePriority = 'hoch' | 'mittel' | 'niedrig';

export type CommandStructureStatus = 'geplant' | 'aktiv' | 'abgeschlossen';

export type CommandOrderStatus = 'erteilt' | 'in_ausfuehrung' | 'erledigt' | 'korrektur';

export interface CommandPlan {
  id: string;
  incidentId: string;
  title: string;
  fuehrungsstufe: Fuehrungsstufe;
  einsatzleiter: string;
  fuehrungsassistent: string;
  s1Personal: string;
  s2Lage: string;
  s3Einsatz: string;
  s4Versorgung: string;
  s5Presse: string;
  s6Iuk: string;
  currentPhase: FuehrungsPhase;
  lageSchaden: string;
  lageGefahren: GefahrenMatrixKey[];
  lageKraefte: string;
  lageUmfeld: string;
  beurteilungEntwicklung: string;
  beurteilungOptionen: string;
  entschlussZiel: string;
  entschlussMassnahmen: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  sharedTenantIds?: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommandOrder {
  id: string;
  planId: string;
  incidentId: string;
  einheit: string;
  auftrag: string;
  mittel: string;
  ziel: string;
  weg: string;
  status: CommandOrderStatus;
  feedback: string;
  issuedAt: string;
  issuedBy: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  sharedTenantIds?: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommandStructureItem {
  id: string;
  incidentId: string;
  kind: CommandStructureKind;
  code: string;
  name: string;
  parentId: string;
  leader: string;
  radioChannel: string;
  location: string;
  mission: string;
  priority: CommandStructurePriority;
  status: CommandStructureStatus;
  strength: string;
  capacity: number;
  assignedVehicles: string[];
  brigadeId: BrigadeId;
  scope: WorkScope;
  tenantId?: string;
  sharedTenantIds?: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// =============================================================================
// Echtzeit-Einsatzkommunikation (Just-in-Time Chat)
// =============================================================================
export type ChatChannel = 'fuehrung' | 'lagekarte' | 'logistik' | 'dringend';

export type ChatPriority = 'normal' | 'dringend';

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  priority: ChatPriority;
  text: string;
  senderName: string;
  senderRole: string;
  incidentId: string;
  tenantId: string;
  sharedTenantIds?: string[];
  createdBy: string;
  createdAt?: unknown;
}

// =============================================================================
// Echtzeit-Präsenz (Online / Offline Status der Mitglieder)
// =============================================================================
export interface UserPresence {
  uid: string;
  displayName: string;
  rank: string;
  brigadeId: BrigadeId;
  role: UserRole;
  tenantId: string;
  isOnline: boolean;
  activeSection: string;
  lastSeenAt?: unknown;
}

// =============================================================================
// Atemschutzablage (FwDV 7 / Fox.112 Export) & Führungsmittelsatz (FMS LRO)
// =============================================================================
export type ScbaDeploymentKind = 'einsatz' | 'uebung' | 'belastungsuebung';

export interface ScbaDeploymentRecord {
  id: string;
  tenantId: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  incidentId: string;
  incidentNumber: string;
  incidentTitle: string;
  deploymentDate: string; // YYYY-MM-DD
  deploymentKind: ScbaDeploymentKind;
  squadName: string;
  radioCallSign: string;
  channelNumber: number;
  supervisorName: string;
  deviceType: string;
  deviceNumbers: string;
  member1: string;
  member2: string;
  member3: string;
  missionArea: string;
  startTime: string;
  startPressureBar: string;
  targetReachedTime: string;
  targetReachedPressureBar: string;
  check1Time: string;
  check1PressureBar: string;
  check2Time: string;
  check2PressureBar: string;
  retreatTime: string;
  retreatPressureBar: string;
  endTime: string;
  endPressureBar: string;
  durationMinutes: number;
  notes: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FmsSheetType =
  | 'fueski_slot'
  | 'kraft'
  | 'extern'
  | 'einsatzstelle'
  | 'tagebuch'
  | 'meldung'
  | 'patient';

export interface FmsEntry {
  id: string;
  tenantId: string;
  brigadeId: BrigadeId;
  scope: WorkScope;
  incidentId: string;
  sheetType: FmsSheetType;
  sortOrder: number;
  timeLabel: string;
  originalTimeLabel: string;
  isBackdated: boolean;
  priority: string;
  status: string;
  code: string;
  orgType: string;
  title: string;
  subtitle: string;
  assignedTo: string;
  radioChannel: string;
  phone: string;
  strengthSoll: number;
  strengthIst: number;
  strengthPa: number;
  s3Time: string;
  s4Time: string;
  s1Time: string;
  s2Time: string;
  s6Time: string;
  doneTime: string;
  category: string;
  gender: string;
  birthDate: string;
  transportVehicle: string;
  transportTarget: string;
  notes: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

