import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  ClipboardList,
  Compass,
  Crosshair,
  Eraser,
  FileDown,
  FilePlus2,
  FileText,
  Grid3X3,
  GripVertical,
  Hand,
  HeartPulse,
  Hospital,
  Layers,
  Link2,
  Map as MapIcon,
  PenTool,
  Plus,
  Printer,
  Radar,
  Radio,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Truck,
  Undo2,
  X,
} from 'lucide-react';
import {
  DRAWING_COLORS,
  INCIDENT_KEYWORDS,
  LOCAL_BRIGADES,
  MAP_HOTSPOTS,
  VEHICLE_TYPE_GROUPS,
  findNearestLocalBrigade,
  getBrigadeById,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { getStationsForTenant } from '../data/fireStationsCatalog';
import {
  MANV_FLEET_CATEGORY_LABELS,
  MANV_INCIDENT_KEYWORDS,
  MANV_STRUCTURE_SYMBOL_TYPES,
  MANV_VEHICLE_PRESETS,
  ManvFleetCategory,
  ManvVehiclePreset,
  getRegionalHospitalsSorted,
} from '../data/manvCatalog';
import { DEFAULT_TENANT_ID, getTenantById } from '../data/tenants';
import {
  createIncident,
  createMapDrawing,
  createTacticalMarker,
  deleteMapDrawing,
  deleteTacticalMarker,
  normalizeSharedTenantIds,
  normalizeTenantId,
  syncIncidentSharedTenants,
  updateIncident,
  updateTacticalMarker,
} from '../lib/firestoreService';
import { getScopedOperatorIdentity } from '../lib/operatorIdentity';
import {
  buildBoundMarkersMap,
  buildMarkerVehicleMap,
  encodeVehicleIdTag,
  extractVehicleIdTag,
  getVehicleAmtLabel,
  getVehicleDepartmentLabel,
  getVehiclePrimaryTitle,
  stripVehicleIdTag,
} from '../lib/vehicleBinding';
import {
  BrigadeId,
  CommandStructureItem,
  DrawingColor,
  DrawingPoint,
  IncidentReport,
  MapDrawing,
  TacticalCategory,
  TacticalMarker,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import {
  TACTICAL_CATEGORY_LABELS,
  TACTICAL_SYMBOLS,
  TacticalSymbolDefinition,
  TacticalSymbolSvg,
  getTacticalSymbol,
  mapVehicleTypeToTacticalSymbol,
} from './TacticalSymbolSvg';
import { VehicleVisual } from './VehicleVisual';
import { LeafletTacticalMapCanvas } from './LeafletTacticalMapCanvas';
import { ManvTriageBar } from './ManvTriageBar';
import { getSymbolTypeForStructure } from './Fwdv100View';
import { PageHeader } from './PageHeader';

interface TacticalMapViewProps {
  mapVariant?: 'standard' | 'manv';
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  commandStructures?: CommandStructureItem[];
  focusTarget: { lat: number; lng: number; zoom: number; incidentId?: string; nonce: number } | null;
  pendingVehicleToPlace?: Vehicle | null;
  onConsumePendingVehicle?: () => void;
  pendingStructureToPlace?: CommandStructureItem | null;
  onConsumePendingStructure?: () => void;
  onRefresh: () => Promise<void>;
  onOpenIncidentNote?: (incidentId: string) => void;
  onExportFallbackPdf?: (incidentId?: string) => void;
  onPrintFallback?: (incidentId?: string) => void;
}

const RAW_GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const GOOGLE_MAPS_API_KEY =
  RAW_GOOGLE_MAPS_API_KEY.length >= 20 &&
  !RAW_GOOGLE_MAPS_API_KEY.toUpperCase().includes('MY_GOOGLE_MAPS') &&
  !RAW_GOOGLE_MAPS_API_KEY.toUpperCase().includes('YOUR_API_KEY')
    ? RAW_GOOGLE_MAPS_API_KEY
    : '';
const DND_MIME = 'application/x-elw-tactical-symbol';
const DND_VEHICLE_MIME = 'application/x-elw-tactical-vehicle';

const PEN_WIDTHS = [
  { label: 'Fein', value: 3 },
  { label: 'Mittel', value: 5 },
  { label: 'Stark', value: 8 },
] as const;

type PixelToLatLngFn = (x: number, y: number, width: number, height: number) => DrawingPoint | null;

function formatClockNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function nowLocalInputValue(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function appendBoundedSummary(existing: string, line: string): string {
  const next = existing ? `${existing}\n${line}` : line;
  if (next.length <= 2950) return next;
  // Keep newest entries within the 3000-char Firestore boundary
  return `…\n${next.slice(next.length - 2940)}`;
}

function inferKeywordFromSymbol(symbolType: string): string {
  if (symbolType === 'BRAND') return INCIDENT_KEYWORDS[1];
  if (symbolType === 'ABC' || symbolType === 'EX') return INCIDENT_KEYWORDS[9];
  if (symbolType === 'THL' || symbolType === 'SPERRUNG') return INCIDENT_KEYWORDS[6];
  if (symbolType === 'DLRG' || symbolType === 'OW') return INCIDENT_KEYWORDS[8];
  return INCIDENT_KEYWORDS[5];
}

const CameraController: React.FC<{
  target: { lat: number; lng: number; zoom: number; nonce: number } | null;
}> = ({ target }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo({ lat: target.lat, lng: target.lng });
    map.setZoom(target.zoom);
  }, [map, target?.lat, target?.lng, target?.zoom, target?.nonce]);

  return null;
};

interface GoogleMapsLatLngLike {
  lat(): number;
  lng(): number;
}

interface GoogleMapsOverlayViewInstance {
  draw: () => void;
  setMap: (map: unknown) => void;
  getProjection: () => {
    fromContainerPixelToLatLng: (pt: unknown) => GoogleMapsLatLngLike | null;
  } | null;
}

interface GoogleMapsPolylineInstance {
  addListener: (eventName: string, handler: () => void) => void;
  setMap: (map: unknown) => void;
}

interface GoogleMapsRuntimeApi {
  OverlayView: new () => GoogleMapsOverlayViewInstance;
  Point: new (x: number, y: number) => unknown;
  Polyline: new (opts: {
    path: DrawingPoint[];
    strokeColor: string;
    strokeOpacity: number;
    strokeWeight: number;
    clickable: boolean;
    zIndex: number;
    map: unknown;
  }) => GoogleMapsPolylineInstance;
  event: {
    clearInstanceListeners: (instance: unknown) => void;
  };
}

function getGoogleMapsApi(): GoogleMapsRuntimeApi | null {
  const g = (window as unknown as { google?: { maps?: GoogleMapsRuntimeApi } }).google;
  return g?.maps ?? null;
}

/**
 * Bridges screen pixel coordinates (from HTML5 Drag & Drop or Pointer Pen)
 * into exact Google Maps geographic coordinates via OverlayView projection.
 */
const MapProjectionBridge: React.FC<{
  converterRef: React.MutableRefObject<PixelToLatLngFn | null>;
}> = ({ converterRef }) => {
  const map = useMap();

  useEffect(() => {
    const mapsApi = getGoogleMapsApi();
    if (!map || !mapsApi) return;

    const overlay = new mapsApi.OverlayView();
    overlay.draw = () => {
      // Required no-op for projection access
    };
    overlay.setMap(map);

    converterRef.current = (x: number, y: number, width: number, height: number) => {
      const projection = overlay.getProjection();
      if (projection) {
        const latLng = projection.fromContainerPixelToLatLng(new mapsApi.Point(x, y));
        if (latLng) {
          return {
            lat: Number(latLng.lat().toFixed(6)),
            lng: Number(latLng.lng().toFixed(6)),
          };
        }
      }
      const bounds = map.getBounds();
      if (!bounds || width <= 0 || height <= 0) return null;
      const ne = bounds.getNorthEast();
      const sw = bounds.getSouthWest();
      const lng = sw.lng() + (x / width) * (ne.lng() - sw.lng());
      const lat = ne.lat() - (y / height) * (ne.lat() - sw.lat());
      return {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
    };

    return () => {
      converterRef.current = null;
      overlay.setMap(null);
    };
  }, [map, converterRef]);

  return null;
};

/**
 * Renders persisted MapDrawing polylines directly on Google Maps so they
 * remain geo-anchored during pan, zoom, and map-type switches.
 */
const MapDrawingsLayer: React.FC<{
  drawings: MapDrawing[];
  selectedDrawingId: string | null;
  penMode: boolean;
  onSelectDrawing: (id: string) => void;
}> = ({ drawings, selectedDrawingId, penMode, onSelectDrawing }) => {
  const map = useMap();

  useEffect(() => {
    const mapsApi = getGoogleMapsApi();
    if (!map || !mapsApi) return;

    const createdPolylines: GoogleMapsPolylineInstance[] = [];

    for (const drawing of drawings) {
      if (!drawing.points || drawing.points.length < 2) continue;
      const isSelected = drawing.id === selectedDrawingId;

      if (isSelected) {
        const halo = new mapsApi.Polyline({
          path: drawing.points,
          strokeColor: '#38bdf8',
          strokeOpacity: 0.75,
          strokeWeight: drawing.strokeWeight + 6,
          clickable: false,
          zIndex: 8,
          map,
        });
        createdPolylines.push(halo);
      }

      const line = new mapsApi.Polyline({
        path: drawing.points,
        strokeColor: drawing.color,
        strokeOpacity: 0.95,
        strokeWeight: drawing.strokeWeight,
        clickable: !penMode,
        zIndex: isSelected ? 10 : 6,
        map,
      });

      if (!penMode) {
        line.addListener('click', () => {
          onSelectDrawing(drawing.id);
        });
      }

      createdPolylines.push(line);
    }

    return () => {
      for (const poly of createdPolylines) {
        mapsApi.event.clearInstanceListeners(poly);
        poly.setMap(null);
      }
    };
  }, [map, drawings, selectedDrawingId, penMode, onSelectDrawing]);

  return null;
};

interface PlacingPayload {
  symbol: TacticalSymbolDefinition;
  customLabel?: string;
  customCallSign?: string;
  customNotes?: string;
}

export const TacticalMapView: React.FC<TacticalMapViewProps> = ({
  mapVariant = 'standard',
  currentUser,
  activeTenant,
  workMode,
  activeBrigadeId,
  markers,
  drawings,
  incidents,
  vehicles,
  commandStructures = [],
  focusTarget,
  pendingVehicleToPlace,
  onConsumePendingVehicle,
  pendingStructureToPlace,
  onConsumePendingStructure,
  onRefresh,
  onOpenIncidentNote,
  onExportFallbackPdf,
  onPrintFallback,
}) => {
  const isManv = mapVariant === 'manv';
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;

  const [surfaceMode, setSurfaceMode] = useState<'map' | 'whiteboard'>('map');
  const [showWhiteboardGrid, setShowWhiteboardGrid] = useState(true);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid' | 'satellite' | 'terrain'>(
    'hybrid'
  );
  const { ownStations, surroundingStations } = useMemo(
    () => getStationsForTenant(activeTenant, 15),
    [activeTenant]
  );
  const regionalHospitals = useMemo(
    () => getRegionalHospitalsSorted(activeTenant.centerLat, activeTenant.centerLng),
    [activeTenant.centerLat, activeTenant.centerLng]
  );
  const ownStationsButtonLabel =
    activeTenant.type === 'stadt'
      ? 'Stadt-Wehren'
      : activeTenant.type === 'gemeinde'
        ? 'Gemeinde-Wehren'
        : 'Amt-Wehren';

  const [useFreeMapEngine, setUseFreeMapEngine] = useState<boolean>(!GOOGLE_MAPS_API_KEY);
  const [showStations, setShowStations] = useState(!isManv);
  const [showSurroundingStations, setShowSurroundingStations] = useState(!isManv);
  const [showHospitals, setShowHospitals] = useState(isManv);

  useEffect(() => {
    const onFallback = () => setUseFreeMapEngine(true);
    window.addEventListener('gmp-map-fallback', onFallback);
    window.addEventListener('gmp-quota-exceeded', onFallback);
    return () => {
      window.removeEventListener('gmp-map-fallback', onFallback);
      window.removeEventListener('gmp-quota-exceeded', onFallback);
    };
  }, []);
  const [incidentFilter, setIncidentFilter] = useState<string>('all');
  const [paletteCategory, setPaletteCategory] = useState<
    'manv_flotte' | 'manv_struktur' | 'amtsfahrzeuge' | 'fwdv100' | TacticalCategory
  >(isManv ? 'manv_flotte' : 'amtsfahrzeuge');
  const [manvFleetCategory, setManvFleetCategory] = useState<ManvFleetCategory>('mtf');
  const [manvFleetSearch, setManvFleetSearch] = useState('');
  const [paletteVehicleScope, setPaletteVehicleScope] = useState<'tenant' | 'all'>('tenant');
  const [paletteVehicleSearch, setPaletteVehicleSearch] = useState('');
  const [symbolSearch, setSymbolSearch] = useState('');
  const [placingPayload, setPlacingPayload] = useState<PlacingPayload | null>(null);
  const [placementScope, setPlacementScope] = useState<WorkScope>(workMode);
  const [selectedCatalogVehicle, setSelectedCatalogVehicle] = useState<string>(
    isManv ? 'GW-San MTF (Bund)' : VEHICLE_TYPE_GROUPS[0].types[0]
  );
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resettingMap, setResettingMap] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);

  // Hover-only tooltip state (replaces sticky InfoWindows completely!)
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null);
  const [hoveredStationKey, setHoveredStationKey] = useState<string | null>(null);

  // New Lagekarte (= auto-create coupled Einsatznotiz) inline modal/bar
  const [newMapModalOpen, setNewMapModalOpen] = useState(false);
  const [newMapTitle, setNewMapTitle] = useState('');
  const [newMapKeyword, setNewMapKeyword] = useState(
    isManv ? MANV_INCIDENT_KEYWORDS[0] : INCIDENT_KEYWORDS[6]
  );
  const [newMapLocation, setNewMapLocation] = useState('');
  const [creatingLagekarte, setCreatingLagekarte] = useState(false);

  // Keep a ref to latest incidents & incidentFilter so rapid sequential drops
  // accumulate smoothly onto the same auto-created Einsatznotiz
  const incidentsRef = useRef<IncidentReport[]>(incidents);
  incidentsRef.current = incidents;
  const incidentFilterRef = useRef<string>(incidentFilter);
  incidentFilterRef.current = incidentFilter;
  const localIncidentShadowRef = useRef<Record<string, IncidentReport>>({});

  // Drag & Drop state
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const pixelToLatLngRef = useRef<PixelToLatLngFn | null>(null);
  const draggedPayloadRef = useRef<PlacingPayload | null>(null);
  const [isDragOverMap, setIsDragOverMap] = useState(false);

  // Multi-Color Drawing Pen state
  const [penMode, setPenMode] = useState(false);
  const [penColor, setPenColor] = useState<DrawingColor>('#ef4444');
  const [penWidth, setPenWidth] = useState<number>(5);
  const [isDrawingStroke, setIsDrawingStroke] = useState(false);
  const [liveScreenPoints, setLiveScreenPoints] = useState<{ x: number; y: number }[]>([]);
  const liveGeoPointsRef = useRef<DrawingPoint[]>([]);
  const lastScreenPtRef = useRef<{ x: number; y: number } | null>(null);
  const [savingDrawing, setSavingDrawing] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);

  // Selected marker for editing/inspection in bottom bar
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCallSign, setEditCallSign] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editRotation, setEditRotation] = useState(0);
  const [editScope, setEditScope] = useState<WorkScope>('amt');
  const [savingMarker, setSavingMarker] = useState(false);

  // Coupled Einsatznotiz quick-note logging & auto-sync feedback
  const [quickMeasureText, setQuickMeasureText] = useState('');
  const [loggingMeasure, setLoggingMeasure] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setSyncNotice(msg);
  }, []);

  useEffect(() => {
    if (!syncNotice) return;
    const t = setTimeout(() => setSyncNotice(null), 4500);
    return () => clearTimeout(t);
  }, [syncNotice]);

  useEffect(() => {
    setPlacementScope(workMode);
  }, [workMode]);

  useEffect(() => {
    setShowStations(!isManv);
    setShowSurroundingStations(!isManv);
    setShowHospitals(isManv);
    setIncidentFilter('all');
    setCameraTarget({
      lat: activeTenant.centerLat,
      lng: activeTenant.centerLng,
      zoom: activeTenant.defaultZoom,
      nonce: Date.now(),
    });
  }, [activeTenant.id, activeTenant.centerLat, activeTenant.centerLng, activeTenant.defaultZoom, isManv]);

  useEffect(() => {
    if (focusTarget) {
      setCameraTarget({
        lat: focusTarget.lat,
        lng: focusTarget.lng,
        zoom: focusTarget.zoom,
        nonce: focusTarget.nonce,
      });
      if (focusTarget.incidentId) {
        setIncidentFilter(focusTarget.incidentId);
      }
    }
  }, [focusTarget]);

  const selectedMarker = markers.find((m) => m.id === selectedMarkerId) || null;
  const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId) || null;

  const openMarkerInspector = (m: TacticalMarker) => {
    setSelectedDrawingId(null);
    setSelectedMarkerId(m.id);
    setEditLabel(m.label);
    setEditCallSign(m.callSign || '');
    setEditNotes(stripVehicleIdTag(m.notes || ''));
    setEditRotation(m.rotation || 0);
    setEditScope(m.scope);
  };

  /**
   * Resolves the currently active Einsatzbericht-Notiz for the Lagekarte.
   * If none is active yet (filter is 'all' or 'infra'), automatically creates
   * a new Einsatzbericht-Notiz in Firestore and switches the map onto it so
   * every Drag & Drop / Sketch detail lands directly in that report!
   */
  const ensureLinkedIncident = useCallback(
    async (
      lat: number,
      lng: number,
      triggerLabel: string,
      symbolType: string
    ): Promise<IncidentReport> => {
      const currentFilter = incidentFilterRef.current;
      if (currentFilter !== 'all' && currentFilter !== 'infra') {
        const existing =
          incidentsRef.current.find((i) => i.id === currentFilter) ||
          localIncidentShadowRef.current[currentFilter];
        if (existing) return existing;
      }

      const nearest = findNearestLocalBrigade(lat, lng);
      const targetBrigade: BrigadeId = isWarnowWest
        ? isAdmin && activeBrigadeId !== 'amt'
          ? activeBrigadeId
          : currentUser.brigadeId === 'amt'
            ? nearest.id
            : currentUser.brigadeId
        : currentUser.brigadeId;
      const numPrefix = isWarnowWest
        ? 'WW'
        : activeTenant.shortName
            .replace(/[^A-Za-z0-9]/g, '')
            .slice(0, 3)
            .toUpperCase() || 'EF';
      const nextNum = `${new Date().getFullYear()}-${numPrefix}-${String(
        incidentsRef.current.length + 1
      ).padStart(3, '0')}`;
      const alarmTime = nowLocalInputValue();
      const inferredKeyword = isManv
        ? MANV_INCIDENT_KEYWORDS[0]
        : inferKeywordFromSymbol(symbolType);
      const muniName = isWarnowWest
        ? nearest.municipality
        : activeTenant.municipalities[0] || activeTenant.seat;
      const title = `${isManv ? 'MANV-Lagekarte' : 'Lagekarte'} ${muniName} – ${triggerLabel}`.slice(
        0,
        155
      );
      const locationStr = `${muniName} (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
      const commander = getScopedOperatorIdentity(currentUser, activeTenant).commanderLine;

      const payload: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'> = {
        incidentNumber: nextNum,
        keyword: inferredKeyword,
        title,
        location: locationStr,
        municipality: muniName,
        corridorTag: 'Ortslage / Wohngebiet',
        brigadeId: targetBrigade,
        scope: isWarnowWest ? placementScope : 'amt',
        status: 'aktiv',
        alarmTime,
        endTime: '',
        commander,
        personnelCount: 0,
        involvedVehicles: [],
        involvedBrigades: [isWarnowWest ? targetBrigade : muniName],
        summary: `[${formatClockNow()}] ${isManv ? 'MANV-/RD-Lagekarte' : 'Lagekarte'} automatisch angelegt (Einsatznotiz ${nextNum}).`,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        tenantId: activeTenant.id,
        sharedTenantIds: [],
      };

      const newId = await createIncident(currentUser.uid, payload);
      const createdObj: IncidentReport = {
        id: newId,
        ...payload,
        createdBy: currentUser.uid,
      };
      localIncidentShadowRef.current[newId] = createdObj;
      incidentFilterRef.current = newId;
      setIncidentFilter(newId);
      flashNotice(`Einsatznotiz ${nextNum} automatisch für diese Lagekarte angelegt.`);
      return createdObj;
    },
    [
      activeBrigadeId,
      activeTenant,
      currentUser,
      flashNotice,
      isAdmin,
      isManv,
      isWarnowWest,
      placementScope,
    ]
  );

  /**
   * Appends a structured timestamped detail line (and optional vehicle/unit) directly
   * into the coupled Einsatzbericht-Notiz in Firestore.
   */
  const logDetailIntoIncident = useCallback(
    async (
      inc: IncidentReport,
      detailLine: string,
      addVehicleEntry?: string
    ): Promise<void> => {
      const latest =
        incidentsRef.current.find((i) => i.id === inc.id) ||
        localIncidentShadowRef.current[inc.id] ||
        inc;
      const stampedLine = `[${formatClockNow()}] ${detailLine}`;
      const nextSummary = appendBoundedSummary(latest.summary || '', stampedLine);
      const nextVehicles = [...(latest.involvedVehicles || [])];
      const cleanVeh = (addVehicleEntry || '').trim().slice(0, 80);
      if (cleanVeh && !nextVehicles.includes(cleanVeh) && nextVehicles.length < 30) {
        nextVehicles.push(cleanVeh);
      }

      const updatedShadow: IncidentReport = {
        ...latest,
        summary: nextSummary,
        involvedVehicles: nextVehicles,
      };
      localIncidentShadowRef.current[inc.id] = updatedShadow;

      await updateIncident(inc.id, {
        summary: nextSummary,
        involvedVehicles: nextVehicles,
      });
    },
    []
  );

  const handleCreateLagekarteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLagekarte(true);
    try {
      const defaultBrigade: BrigadeId = isWarnowWest
        ? isAdmin && activeBrigadeId !== 'amt'
          ? activeBrigadeId
          : currentUser.brigadeId === 'amt'
            ? 'staebelow'
            : currentUser.brigadeId
        : currentUser.brigadeId;
      const bMeta = getBrigadeById(defaultBrigade);
      const numPrefix = isWarnowWest
        ? 'WW'
        : activeTenant.shortName
            .replace(/[^A-Za-z0-9]/g, '')
            .slice(0, 3)
            .toUpperCase() || 'EF';
      const nextNum = `${new Date().getFullYear()}-${numPrefix}-${String(
        incidentsRef.current.length + 1
      ).padStart(3, '0')}`;
      const defaultMuni = isWarnowWest
        ? bMeta.municipality
        : activeTenant.municipalities[0] || activeTenant.seat;
      const cleanTitle =
        newMapTitle.trim() || `Lagekarte ${defaultMuni} (${formatClockNow()} Uhr)`;
      const cleanLoc = newMapLocation.trim() || `${defaultMuni} (${activeTenant.name})`;

      const payload: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'> = {
        incidentNumber: nextNum,
        keyword: newMapKeyword,
        title: cleanTitle.slice(0, 155),
        location: cleanLoc.slice(0, 195),
        municipality: defaultMuni,
        corridorTag: 'Ortslage / Wohngebiet',
        brigadeId: defaultBrigade,
        scope: isWarnowWest ? placementScope : 'amt',
        status: 'aktiv',
        alarmTime: nowLocalInputValue(),
        endTime: '',
        commander: getScopedOperatorIdentity(currentUser, activeTenant).commanderLine,
        personnelCount: 0,
        involvedVehicles: [],
        involvedBrigades: [isWarnowWest ? defaultBrigade : defaultMuni],
        summary: `[${formatClockNow()}] Neue Lagekarte angelegt – alle per Drag & Drop eingefügten Zeichen, Fahrzeuge und Skizzen werden automatisch hier dokumentiert.`,
        lat: isWarnowWest ? bMeta.lat : activeTenant.centerLat,
        lng: isWarnowWest ? bMeta.lng : activeTenant.centerLng,
        tenantId: activeTenant.id,
        sharedTenantIds: [],
      };

      const newId = await createIncident(currentUser.uid, payload);
      localIncidentShadowRef.current[newId] = {
        id: newId,
        ...payload,
        createdBy: currentUser.uid,
      };
      incidentFilterRef.current = newId;
      setIncidentFilter(newId);
      setNewMapModalOpen(false);
      setNewMapTitle('');
      setNewMapLocation('');
      await onRefresh();
      flashNotice(`Neue Lagekarte & Einsatznotiz ${nextNum} erstellt und gekoppelt.`);
    } finally {
      setCreatingLagekarte(false);
    }
  };

  const placePayloadAtCoords = useCallback(
    async (payload: PlacingPayload, lat: number, lng: number) => {
      setSavingMarker(true);
      try {
        const sym = payload.symbol;
        const label = (payload.customLabel || sym.defaultLabel).slice(0, 100);
        const callSign = (payload.customCallSign || '').slice(0, 80);
        const notes = (payload.customNotes || '').slice(0, 500);

        const targetBrigade: BrigadeId =
          isWarnowWest && isAdmin && activeBrigadeId !== 'amt'
            ? activeBrigadeId
            : currentUser.brigadeId;

        // Auto-create or reuse coupled Einsatzbericht-Notiz
        const linkedInc = await ensureLinkedIncident(lat, lng, label, sym.type);
        const ownerTenantId = normalizeTenantId(linkedInc.tenantId);
        const existingShared = normalizeSharedTenantIds(linkedInc.sharedTenantIds, ownerTenantId);

        // Detect if a placed vehicle belongs to another Amt -> auto-enable Amtshilfe sharing!
        const placedVehicleId = extractVehicleIdTag(notes);
        const placedVehicle = placedVehicleId
          ? vehicles.find((v) => v.id === placedVehicleId)
          : callSign
            ? vehicles.find((v) => v.callSign && v.callSign.toLowerCase() === callSign.toLowerCase())
            : undefined;
        const externalTenantId =
          placedVehicle && normalizeTenantId(placedVehicle.tenantId) !== ownerTenantId
            ? normalizeTenantId(placedVehicle.tenantId)
            : null;
        const nextShared = externalTenantId
          ? normalizeSharedTenantIds([...existingShared, externalTenantId], ownerTenantId)
          : existingShared;
        const sharedGrew = nextShared.length > existingShared.length;

        const markerShared = normalizeSharedTenantIds(
          [ownerTenantId, ...nextShared],
          activeTenant.id
        );

        const newId = await createTacticalMarker(currentUser.uid, {
          symbolType: sym.type,
          category: sym.category,
          label,
          callSign,
          notes,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          rotation: 0,
          brigadeId: targetBrigade,
          scope: isWarnowWest ? placementScope : 'amt',
          incidentId: linkedInc.id,
          tenantId: activeTenant.id,
          sharedTenantIds: markerShared,
        });

        if (sharedGrew && (ownerTenantId === activeTenant.id || isAdmin)) {
          localIncidentShadowRef.current[linkedInc.id] = {
            ...linkedInc,
            sharedTenantIds: nextShared,
          };
          await syncIncidentSharedTenants(linkedInc.id, ownerTenantId, nextShared);
        }

        // Automatically write EVERY detail from Drag & Drop into the coupled Einsatznotiz
        const cleanNotesForLog = stripVehicleIdTag(notes);
        const categoryLabel = TACTICAL_CATEGORY_LABELS[sym.category];
        const detailText = `[Lagekarte · Einfügung] ${label} (${sym.label} · ${categoryLabel})${
          callSign ? ` · Rufname/Mittel: ${callSign}` : ''
        }${cleanNotesForLog ? ` · ${cleanNotesForLog}` : ''} · Position ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        const vehicleToAdd =
          sym.category === 'einheiten' ? callSign || label : callSign || undefined;

        await logDetailIntoIncident(linkedInc, detailText, vehicleToAdd);

        setPlacingPayload(null);
        await onRefresh();
        setSelectedDrawingId(null);
        setSelectedMarkerId(newId);
        setEditLabel(label);
        setEditCallSign(callSign);
        setEditNotes(cleanNotesForLog);
        setEditRotation(0);
        setEditScope(placementScope);
        if (sharedGrew && externalTenantId) {
          const extName = getTenantById(externalTenantId).name;
          flashNotice(
            `„${label}“ eingefügt – Amtshilfe für ${extName} automatisch freigegeben.`
          );
        } else {
          flashNotice(`„${label}“ eingefügt – Fahrzeug ist jetzt als „Im Einsatz gebunden“ markiert.`);
        }
      } finally {
        setSavingMarker(false);
      }
    },
    [
      activeBrigadeId,
      activeTenant.id,
      currentUser.brigadeId,
      currentUser.uid,
      ensureLinkedIncident,
      flashNotice,
      isAdmin,
      isWarnowWest,
      logDetailIntoIncident,
      onRefresh,
      placementScope,
      vehicles,
    ]
  );

  const handleMapClick = async (ev: MapMouseEvent) => {
    if (penMode) return;
    const latLng = ev.detail.latLng;
    if (!placingPayload || !latLng) return;
    await placePayloadAtCoords(placingPayload, latLng.lat, latLng.lng);
  };

  const handlePaletteDragStart = (
    e: React.DragEvent<HTMLElement>,
    payload: PlacingPayload
  ) => {
    draggedPayloadRef.current = payload;
    setPenMode(false);
    setPlacingPayload(null);
    try {
      e.dataTransfer.setData(DND_MIME, payload.symbol.type);
      e.dataTransfer.setData(
        DND_VEHICLE_MIME,
        JSON.stringify({
          symbolType: payload.symbol.type,
          customLabel: payload.customLabel || '',
          customCallSign: payload.customCallSign || '',
          customNotes: payload.customNotes || '',
        })
      );
      e.dataTransfer.setData('text/plain', payload.customLabel || payload.symbol.type);
      e.dataTransfer.effectAllowed = 'copy';
    } catch {
      // Fallback handled by draggedPayloadRef
    }
  };

  const handlePaletteDragEnd = () => {
    draggedPayloadRef.current = null;
    setIsDragOverMap(false);
  };

  const handleMapDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOverMap) setIsDragOverMap(true);
  };

  const handleMapDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOverMap(false);
    }
  };

  const handleMapDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverMap(false);

    let payload: PlacingPayload | null = draggedPayloadRef.current;
    draggedPayloadRef.current = null;

    if (!payload) {
      const symbolType = e.dataTransfer.getData(DND_MIME) || e.dataTransfer.getData('text/plain');
      const rawVeh = e.dataTransfer.getData(DND_VEHICLE_MIME);
      if (rawVeh) {
        try {
          const parsed = JSON.parse(rawVeh) as {
            symbolType?: string;
            customLabel?: string;
            customCallSign?: string;
            customNotes?: string;
          };
          payload = {
            symbol: getTacticalSymbol(parsed.symbolType || symbolType),
            customLabel: parsed.customLabel || undefined,
            customCallSign: parsed.customCallSign || undefined,
            customNotes: parsed.customNotes || undefined,
          };
        } catch {
          if (symbolType) {
            payload = {
              symbol: getTacticalSymbol(symbolType),
              customLabel: rawVeh || undefined,
              customCallSign: rawVeh || undefined,
            };
          }
        }
      } else if (symbolType) {
        payload = {
          symbol: getTacticalSymbol(symbolType),
        };
      }
      if (!payload) return;
    }

    const rect = mapContainerRef.current?.getBoundingClientRect();
    if (!rect || !pixelToLatLngRef.current) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const coords = pixelToLatLngRef.current(x, y, rect.width, rect.height);
    if (!coords) return;

    await placePayloadAtCoords(payload, coords.lat, coords.lng);
  };

  const moveMarkerToCoords = useCallback(
    async (marker: TacticalMarker, nextLat: number, nextLng: number) => {
      setSavingMarker(true);
      try {
        await updateTacticalMarker(marker.id, { lat: nextLat, lng: nextLng });
        if (marker.incidentId) {
          const linked =
            incidentsRef.current.find((i) => i.id === marker.incidentId) ||
            localIncidentShadowRef.current[marker.incidentId];
          if (linked) {
            await logDetailIntoIncident(
              linked,
              `[Lagekarte · Verschoben] ${marker.label}${
                marker.callSign ? ` (${marker.callSign})` : ''
              } → neue Position ${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`
            );
            flashNotice(
              `Neue Position von „${marker.label}“ in Einsatznotiz ${linked.incidentNumber} übernommen.`
            );
          }
        }
        await onRefresh();
      } finally {
        setSavingMarker(false);
      }
    },
    [flashNotice, logDetailIntoIncident, onRefresh]
  );

  const handleMarkerDragEnd = async (
    marker: TacticalMarker,
    ev: { latLng?: GoogleMapsLatLngLike | null }
  ) => {
    if (!ev.latLng) return;
    const nextLat = Number(ev.latLng.lat().toFixed(6));
    const nextLng = Number(ev.latLng.lng().toFixed(6));
    await moveMarkerToCoords(marker, nextLat, nextLng);
  };

  // Freehand Pen Drawing Pointer Handlers
  const handlePenPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!penMode || e.button !== 0) return;
    const rect = mapContainerRef.current?.getBoundingClientRect();
    if (!rect || !pixelToLatLngRef.current) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const geo = pixelToLatLngRef.current(x, y, rect.width, rect.height);
    if (!geo) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedMarkerId(null);
    setSelectedDrawingId(null);
    setIsDrawingStroke(true);
    lastScreenPtRef.current = { x, y };
    setLiveScreenPoints([{ x, y }]);
    liveGeoPointsRef.current = [geo];
  };

  const handlePenPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingStroke || !penMode) return;
    const rect = mapContainerRef.current?.getBoundingClientRect();
    if (!rect || !pixelToLatLngRef.current) return;

    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    const prev = lastScreenPtRef.current;
    if (prev) {
      const dist = Math.hypot(x - prev.x, y - prev.y);
      if (dist < 6) return;
    }

    if (liveGeoPointsRef.current.length >= 145) return;

    const geo = pixelToLatLngRef.current(x, y, rect.width, rect.height);
    if (!geo) return;

    lastScreenPtRef.current = { x, y };
    liveGeoPointsRef.current.push(geo);
    setLiveScreenPoints((pts) => [...pts, { x, y }]);
  };

  const finishPenStroke = async () => {
    if (!isDrawingStroke) return;
    setIsDrawingStroke(false);
    const points = [...liveGeoPointsRef.current];
    liveGeoPointsRef.current = [];
    lastScreenPtRef.current = null;
    setLiveScreenPoints([]);

    if (points.length < 2) return;

    setSavingDrawing(true);
    try {
      const targetBrigade: BrigadeId =
        isAdmin && activeBrigadeId !== 'amt' ? activeBrigadeId : currentUser.brigadeId;
      const colorInfo = DRAWING_COLORS.find((c) => c.hex === penColor);
      const label = colorInfo ? `${colorInfo.label} (${colorInfo.hint})` : 'Freihandzeichnung';

      const linkedInc = await ensureLinkedIncident(
        points[0].lat,
        points[0].lng,
        `Skizze ${colorInfo?.label || ''}`.trim(),
        'EL'
      );

      const ownerTenantId = normalizeTenantId(linkedInc.tenantId);
      const drawingShared = normalizeSharedTenantIds(
        [ownerTenantId, ...(linkedInc.sharedTenantIds || [])],
        activeTenant.id
      );

      await createMapDrawing(currentUser.uid, {
        points,
        color: penColor,
        strokeWeight: penWidth,
        label,
        brigadeId: targetBrigade,
        scope: isWarnowWest ? placementScope : 'amt',
        incidentId: linkedInc.id,
        tenantId: activeTenant.id,
        sharedTenantIds: drawingShared,
      });

      await logDetailIntoIncident(
        linkedInc,
        `[Lagekarte · Skizze] ${label} eingezeichnet (${points.length} Punkte, Start ${points[0].lat.toFixed(5)}, ${points[0].lng.toFixed(5)})`
      );
      await onRefresh();
      flashNotice(`Skizze gespeichert und in Einsatznotiz ${linkedInc.incidentNumber} dokumentiert.`);
    } finally {
      setSavingDrawing(false);
    }
  };

  const handleSaveMarker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMarker) return;
    setSavingMarker(true);
    try {
      const existingTagId = extractVehicleIdTag(selectedMarker.notes);
      const cleanEditNotes = stripVehicleIdTag(editNotes);
      const persistedNotes = existingTagId
        ? `${cleanEditNotes} ${encodeVehicleIdTag(existingTagId)}`.trim().slice(0, 500)
        : cleanEditNotes.slice(0, 500);

      await updateTacticalMarker(selectedMarker.id, {
        label: editLabel,
        callSign: editCallSign,
        notes: persistedNotes,
        rotation: editRotation,
        scope: editScope,
      });
      if (selectedMarker.incidentId) {
        const linked =
          incidentsRef.current.find((i) => i.id === selectedMarker.incidentId) ||
          localIncidentShadowRef.current[selectedMarker.incidentId];
        if (linked) {
          await logDetailIntoIncident(
            linked,
            `[Lagekarte · Detail aktualisiert] ${editLabel}${
              editCallSign ? ` (${editCallSign})` : ''
            }${cleanEditNotes ? ` – ${cleanEditNotes}` : ''}${
              editRotation ? ` · Ausrichtung ${editRotation}°` : ''
            }`,
            editCallSign || undefined
          );
          flashNotice(`Details in Einsatznotiz ${linked.incidentNumber} aktualisiert.`);
        }
      }
      await onRefresh();
    } finally {
      setSavingMarker(false);
    }
  };

  const handleDeleteMarker = async (id: string) => {
    const target = markers.find((m) => m.id === id);
    setSavingMarker(true);
    try {
      await deleteTacticalMarker(id);
      if (target?.incidentId) {
        const linked =
          incidentsRef.current.find((i) => i.id === target.incidentId) ||
          localIncidentShadowRef.current[target.incidentId];
        if (linked) {
          await logDetailIntoIncident(
            linked,
            `[Lagekarte · Entfernt] ${target.label}${
              target.callSign ? ` (${target.callSign})` : ''
            } von der Karte entfernt`
          );
        }
      }
      setSelectedMarkerId(null);
      await onRefresh();
    } finally {
      setSavingMarker(false);
    }
  };

  const filteredMarkers = markers.filter((m) => {
    if (incidentFilter === 'all') return true;
    if (incidentFilter === 'infra') return !m.incidentId;
    return m.incidentId === incidentFilter;
  });

  const filteredDrawings = drawings.filter((d) => {
    if (incidentFilter === 'all') return true;
    if (incidentFilter === 'infra') return !d.incidentId;
    return d.incidentId === incidentFilter;
  });

  const canDeleteMarker = (m: TacticalMarker) =>
    isAdmin ||
    m.createdBy === currentUser.uid ||
    (isBrigadeLeaderRole(currentUser.role) && m.brigadeId === currentUser.brigadeId);

  const canDeleteDrawing = (d: MapDrawing) =>
    isAdmin ||
    d.createdBy === currentUser.uid ||
    (isBrigadeLeaderRole(currentUser.role) && d.brigadeId === currentUser.brigadeId);

  const handleDeleteDrawing = async (id: string) => {
    setSavingDrawing(true);
    try {
      await deleteMapDrawing(id);
      if (selectedDrawingId === id) setSelectedDrawingId(null);
      await onRefresh();
    } finally {
      setSavingDrawing(false);
    }
  };

  const handleUndoLastDrawing = async () => {
    const deletable = filteredDrawings.filter(canDeleteDrawing);
    if (deletable.length === 0) return;
    const last = deletable[deletable.length - 1];
    await handleDeleteDrawing(last.id);
  };

  const handleClearVisibleDrawings = async () => {
    const deletable = filteredDrawings.filter(canDeleteDrawing);
    if (deletable.length === 0) return;
    setSavingDrawing(true);
    try {
      await Promise.all(deletable.map((d) => deleteMapDrawing(d.id)));
      setSelectedDrawingId(null);
      await onRefresh();
    } finally {
      setSavingDrawing(false);
    }
  };

  const trimmedSymbolSearch = symbolSearch.trim().toLowerCase();
  const paletteSymbols = trimmedSymbolSearch
    ? TACTICAL_SYMBOLS.filter(
        (s) =>
          s.label.toLowerCase().includes(trimmedSymbolSearch) ||
          s.defaultLabel.toLowerCase().includes(trimmedSymbolSearch) ||
          s.shortCode.toLowerCase().includes(trimmedSymbolSearch) ||
          s.description.toLowerCase().includes(trimmedSymbolSearch) ||
          TACTICAL_CATEGORY_LABELS[s.category].toLowerCase().includes(trimmedSymbolSearch)
      )
    : paletteCategory === 'manv_struktur'
      ? MANV_STRUCTURE_SYMBOL_TYPES.map((t) => getTacticalSymbol(t))
      : paletteCategory === 'amtsfahrzeuge' ||
          paletteCategory === 'manv_flotte' ||
          paletteCategory === 'fwdv100'
        ? []
        : TACTICAL_SYMBOLS.filter((s) => s.category === paletteCategory);

  const filteredManvPresets = useMemo(() => {
    const q = manvFleetSearch.trim().toLowerCase();
    return MANV_VEHICLE_PRESETS.filter((item) => {
      if (!q && item.category !== manvFleetCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortLabel.toLowerCase().includes(q) ||
        item.subGroup.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.defaultCallSign.toLowerCase().includes(q) ||
        MANV_FLEET_CATEGORY_LABELS[item.category].toLowerCase().includes(q)
      );
    });
  }, [manvFleetCategory, manvFleetSearch]);

  const groupedManvPresets = useMemo(() => {
    const map = new Map<string, ManvVehiclePreset[]>();
    for (const preset of filteredManvPresets) {
      const existing = map.get(preset.subGroup);
      if (existing) existing.push(preset);
      else map.set(preset.subGroup, [preset]);
    }
    return Array.from(map.entries());
  }, [filteredManvPresets]);

  const buildManvPresetPayload = useCallback((preset: ManvVehiclePreset): PlacingPayload => {
    const notesParts = [
      MANV_FLEET_CATEGORY_LABELS[preset.category],
      preset.subGroup,
      preset.capacityNote || '',
      preset.description,
    ].filter(Boolean);
    return {
      symbol: getTacticalSymbol(preset.symbolType),
      customLabel: preset.name,
      customCallSign: preset.defaultCallSign,
      customNotes: notesParts.join(' · ').slice(0, 480),
    };
  }, []);

  const canDeleteSelected = selectedMarker ? canDeleteMarker(selectedMarker) : false;

  const handleSwitchSurfaceMode = (nextMode: 'map' | 'whiteboard') => {
    setSurfaceMode(nextMode);
    if (nextMode === 'whiteboard') {
      if (penColor === '#ffffff') {
        setPenColor('#0f172a');
      }
    } else if (penColor === '#0f172a') {
      setPenColor('#ef4444');
    }
  };

  const handleSelectDrawing = useCallback((id: string) => {
    setSelectedMarkerId(null);
    setSelectedDrawingId(id);
  }, []);

  const liveSvgPolylinePoints = liveScreenPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const deletableMarkerCount = filteredMarkers.filter(canDeleteMarker).length;
  const deletableDrawingCount = filteredDrawings.filter(canDeleteDrawing).length;

  const activeIncident =
    incidentFilter !== 'all' && incidentFilter !== 'infra'
      ? incidents.find((i) => i.id === incidentFilter) ||
        localIncidentShadowRef.current[incidentFilter] ||
        null
      : null;

  const selectedMarkerIncident = selectedMarker?.incidentId
    ? incidents.find((i) => i.id === selectedMarker.incidentId) ||
      localIncidentShadowRef.current[selectedMarker.incidentId] ||
      null
    : null;

  const handleQuickMeasureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeIncident || !quickMeasureText.trim()) return;
    setLoggingMeasure(true);
    try {
      await logDetailIntoIncident(activeIncident, `[Lagekarte · Maßnahme] ${quickMeasureText.trim()}`);
      setQuickMeasureText('');
      await onRefresh();
      flashNotice(`Maßnahme in Einsatznotiz ${activeIncident.incidentNumber} eingetragen.`);
    } finally {
      setLoggingMeasure(false);
    }
  };

  const handleLogTriageSummary = useCallback(
    async (summaryLine: string) => {
      const targetIncident =
        activeIncident ||
        (await ensureLinkedIncident(
          activeTenant.centerLat,
          activeTenant.centerLng,
          'MANV-Sichtung',
          'SICHTUNG'
        ));
      await logDetailIntoIncident(targetIncident, summaryLine);
      await onRefresh();
      flashNotice(`MANV-Sichtungsstand in Einsatznotiz ${targetIncident.incidentNumber} eingetragen.`);
    },
    [
      activeIncident,
      activeTenant.centerLat,
      activeTenant.centerLng,
      ensureLinkedIncident,
      flashNotice,
      logDetailIntoIncident,
      onRefresh,
    ]
  );

  const handleResetMap = async (clearData: boolean) => {
    setResettingMap(true);
    try {
      if (clearData) {
        const markersToDelete = filteredMarkers.filter(canDeleteMarker);
        const drawingsToDelete = filteredDrawings.filter(canDeleteDrawing);
        await Promise.all([
          ...markersToDelete.map((m) => deleteTacticalMarker(m.id)),
          ...drawingsToDelete.map((d) => deleteMapDrawing(d.id)),
        ]);
        if (activeIncident && (markersToDelete.length > 0 || drawingsToDelete.length > 0)) {
          await logDetailIntoIncident(
            activeIncident,
            `[Lagekarte · Zurückgesetzt] Lagekarte geleert (${markersToDelete.length} Zeichen, ${drawingsToDelete.length} Skizzen entfernt)`
          );
        }
        setSelectedMarkerId(null);
        setSelectedDrawingId(null);
        setPlacingPayload(null);
        setPenMode(false);
        setCameraTarget({
          lat: activeTenant.centerLat,
          lng: activeTenant.centerLng,
          zoom: activeTenant.defaultZoom,
          nonce: Date.now(),
        });
        setResetConfirmOpen(false);
        await onRefresh();
        flashNotice(
          `Lagekarte zurückgesetzt (${markersToDelete.length} Zeichen und ${drawingsToDelete.length} Skizzen entfernt).`
        );
      } else {
        setIncidentFilter('all');
        setSelectedMarkerId(null);
        setSelectedDrawingId(null);
        setPlacingPayload(null);
        setPenMode(false);
        setShowStations(true);
        setShowSurroundingStations(true);
        setCameraTarget({
          lat: activeTenant.centerLat,
          lng: activeTenant.centerLng,
          zoom: activeTenant.defaultZoom,
          nonce: Date.now(),
        });
        setResetConfirmOpen(false);
        flashNotice(`Kartenansicht auf ${activeTenant.name} zurückgesetzt.`);
      }
    } finally {
      setResettingMap(false);
    }
  };

  // Live binding lookups: vehicles <-> placed TacticalMarkers on the Lagekarte
  const boundMap = useMemo(() => buildBoundMarkersMap(vehicles, markers), [vehicles, markers]);
  const markerVehicleMap = useMemo(
    () => buildMarkerVehicleMap(markers, vehicles),
    [markers, vehicles]
  );
  const selectedMarkerVehicle = selectedMarker
    ? markerVehicleMap.get(selectedMarker.id)
    : undefined;

  // Vehicles belonging to the active tenant (Amt) sorted by Feuerwehr + Typ
  const sortedTenantVehicles = useMemo(() => {
    return vehicles
      .filter((v) => (v.tenantId || DEFAULT_TENANT_ID) === activeTenant.id)
      .sort((a, b) => {
        const da = getVehicleDepartmentLabel(a);
        const db = getVehicleDepartmentLabel(b);
        if (da !== db) return da.localeCompare(db, 'de');
        return a.vehicleType.localeCompare(b.vehicleType, 'de');
      });
  }, [vehicles, activeTenant.id]);

  // Vehicles displayed in the left palette tab (either active Amt or full Landkreis Rostock with search)
  const paletteVehicles = useMemo(() => {
    const q = paletteVehicleSearch.trim().toLowerCase();
    const base =
      paletteVehicleScope === 'tenant' && !q
        ? sortedTenantVehicles
        : vehicles.filter((v) => {
            if (paletteVehicleScope === 'tenant' && (v.tenantId || DEFAULT_TENANT_ID) !== activeTenant.id) {
              return false;
            }
            if (!q) return true;
            return (
              v.vehicleType.toLowerCase().includes(q) ||
              v.callSign.toLowerCase().includes(q) ||
              getVehicleDepartmentLabel(v).toLowerCase().includes(q) ||
              getVehicleAmtLabel(v).toLowerCase().includes(q) ||
              (v.municipality || '').toLowerCase().includes(q)
            );
          });

    return [...base].sort((a, b) => {
      const aBound = boundMap.has(a.id) ? 0 : 1;
      const bBound = boundMap.has(b.id) ? 0 : 1;
      if (aBound !== bBound) return aBound - bBound;
      const da = getVehicleDepartmentLabel(a);
      const db = getVehicleDepartmentLabel(b);
      if (da !== db) return da.localeCompare(db, 'de');
      return a.vehicleType.localeCompare(b.vehicleType, 'de');
    });
  }, [vehicles, sortedTenantVehicles, paletteVehicleScope, paletteVehicleSearch, activeTenant.id, boundMap]);

  const buildBrigadeVehiclePayload = useCallback((v: Vehicle): PlacingPayload => {
    const symType = mapVehicleTypeToTacticalSymbol(v.vehicleType);
    const deptName = getVehicleDepartmentLabel(v);
    const amtName = getVehicleAmtLabel(v);
    const extraParts = [
      deptName,
      amtName !== deptName ? amtName : '',
      v.buildYear ? `BJ ${v.buildYear}` : '',
      v.waterLiters > 0 ? `${v.waterLiters.toLocaleString('de-DE')} L Wasser` : '',
      v.paCount && v.paCount > 0 ? `${v.paCount} PA` : '',
      v.equipment ? v.equipment : '',
    ].filter(Boolean);
    const idTag = encodeVehicleIdTag(v.id);
    const baseText = extraParts.join(' · ').slice(0, 490 - idTag.length);
    return {
      symbol: getTacticalSymbol(symType),
      customLabel: getVehiclePrimaryTitle(v),
      customCallSign: v.callSign || '',
      customNotes: `${baseText} ${idTag}`.trim(),
    };
  }, []);

  // Build draggable payload for a FwDV 100 command structure (EA / UA / BR / SK)
  const buildStructurePayload = useCallback((item: CommandStructureItem): PlacingPayload => {
    const symType = getSymbolTypeForStructure(item.kind);
    const notesParts = [
      item.leader ? `Führung: ${item.leader}` : '',
      item.strength ? `Stärke: ${item.strength}` : '',
      item.location ? `Ort: ${item.location}` : '',
      item.mission ? item.mission : '',
    ].filter(Boolean);
    return {
      symbol: getTacticalSymbol(symType),
      customLabel: `${item.code} – ${item.name}`,
      customCallSign: item.radioChannel || item.leader || item.code,
      customNotes: notesParts.join(' · ').slice(0, 480),
    };
  }, []);

  // Arm placement mode when user clicks "Auf Lagekarte setzen" from VehiclesView
  useEffect(() => {
    if (!pendingVehicleToPlace) return;
    const payload = buildBrigadeVehiclePayload(pendingVehicleToPlace);
    setPenMode(false);
    setPaletteCategory('amtsfahrzeuge');
    setPlacingPayload(payload);
    flashNotice(
      `Klicken Sie auf die Lagekarte, um „${getVehiclePrimaryTitle(pendingVehicleToPlace)}“ zu platzieren.`
    );
    onConsumePendingVehicle?.();
  }, [pendingVehicleToPlace, buildBrigadeVehiclePayload, flashNotice, onConsumePendingVehicle]);

  // Arm placement mode when user clicks "Auf Karte" from Fwdv100View
  useEffect(() => {
    if (!pendingStructureToPlace) return;
    const payload = buildStructurePayload(pendingStructureToPlace);
    setPenMode(false);
    setPaletteCategory('fwdv100');
    setPlacingPayload(payload);
    if (pendingStructureToPlace.incidentId) {
      setIncidentFilter(pendingStructureToPlace.incidentId);
    }
    flashNotice(
      `Klicken Sie auf die Lagekarte, um „${pendingStructureToPlace.code} – ${pendingStructureToPlace.name}“ nach DV 102 zu platzieren.`
    );
    onConsumePendingStructure?.();
  }, [pendingStructureToPlace, buildStructurePayload, flashNotice, onConsumePendingStructure]);

  // Build draggable payload for the selected dropdown entry (either Amt vehicle or general catalog type)
  const selectedBrigadeVehicle = selectedCatalogVehicle.startsWith('veh::')
    ? vehicles.find((v) => v.id === selectedCatalogVehicle.slice(5)) || null
    : null;
  const isSelectedDropdownVehicleBound = selectedBrigadeVehicle
    ? boundMap.has(selectedBrigadeVehicle.id)
    : false;
  const effectiveCatalogType = selectedBrigadeVehicle
    ? selectedBrigadeVehicle.vehicleType
    : selectedCatalogVehicle.startsWith('veh::')
      ? VEHICLE_TYPE_GROUPS[0].types[0]
      : selectedCatalogVehicle;
  const catalogSymbolType = mapVehicleTypeToTacticalSymbol(effectiveCatalogType);
  const catalogBadgeText = effectiveCatalogType;
  const catalogDisplayTitle = selectedBrigadeVehicle
    ? getVehiclePrimaryTitle(selectedBrigadeVehicle)
    : effectiveCatalogType;
  const catalogDragPayload: PlacingPayload = selectedBrigadeVehicle
    ? buildBrigadeVehiclePayload(selectedBrigadeVehicle)
    : {
        symbol: getTacticalSymbol(catalogSymbolType),
        customLabel: effectiveCatalogType,
        customCallSign: '',
        customNotes: `Fahrzeug/Einsatzmittel: ${effectiveCatalogType}`,
      };

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={
          isManv
            ? `Rettungsdienst & Katastrophenschutz · ${activeTenant.name}`
            : `Taktische Lageführung (DV 102) · ${activeTenant.name}`
        }
        title={
          isManv
            ? `MANV- & Rettungsdienst-Lagekarte · ${activeTenant.name}`
            : `Lagekarte · ${activeTenant.name}`
        }
        subtitle={
          isManv
            ? 'Raumordnung für MANV- und Großlagen mit Sichtungstafel, KatS/SEG-Einheiten, Medical Task Force (MTF) und Zielkrankenhäusern.'
            : 'Ziehen Sie Zeichen, Fahrzeuge oder Skizzen auf Karte, Satellit oder Weißes Blatt — alle Einträge werden automatisch mit der Einsatznotiz gekoppelt.'
        }
        guideSteps={
          isManv
            ? [
                {
                  title: 'MANV-Lage & Sichtungszahlen führen',
                  detail: 'Legen Sie oben eine MANV-Lage an und pflegen Sie SK I–IV direkt in der Sichtungstafel über der Karte.',
                },
                {
                  title: 'RD-, KatS- & MTF-Kräfte setzen',
                  detail: 'Ziehen Sie ELW, BHP 50, Behandlungsplätze, SEG- und MTF-Fahrzeuge per Drag & Drop oder Klick auf die Karte.',
                },
                {
                  title: 'Kliniken & Analog-Export nutzen',
                  detail: 'Blenden Sie Zielkrankenhäuser ein und sichern Sie die Lage jederzeit per PDF-Export oder Direktdruck.',
                },
              ]
            : [
                {
                  title: 'Lage oder Ansicht wählen',
                  detail: 'Wählen Sie unten eine bestehende Einsatznotiz oder legen Sie mit „Neue Lagekarte“ eine frische Lage an.',
                },
                {
                  title: 'Zeichen & Fahrzeuge platzieren',
                  detail: 'Ziehen Sie ein Symbol oder Fahrzeug aus der linken Palette auf die Karte — oder klicken Sie es an und tippen Sie auf die Zielstelle.',
                },
                {
                  title: 'Weißes Blatt & PDF-Rückfall',
                  detail: 'Über der Karte wechseln Sie mit einem Klick zwischen Karte und Weißem Blatt; oben speichern Sie jederzeit ein druckfertiges PDF.',
                },
              ]
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setResetConfirmOpen(false);
                setNewMapModalOpen((o) => !o);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              {isManv ? 'Neue MANV-Lage' : 'Neue Lagekarte'}
            </button>

            {onExportFallbackPdf && (
              <button
                type="button"
                onClick={() =>
                  onExportFallbackPdf(
                    incidentFilter !== 'all' && incidentFilter !== 'infra'
                      ? incidentFilter
                      : undefined
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] text-slate-100 border border-slate-800 hover:border-slate-700 hover:bg-[#121d38] transition-colors whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-rose-400" />
                PDF-Export
              </button>
            )}

            {onPrintFallback && (
              <button
                type="button"
                onClick={() =>
                  onPrintFallback(
                    incidentFilter !== 'all' && incidentFilter !== 'infra'
                      ? incidentFilter
                      : undefined
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] text-slate-100 border border-slate-800 hover:border-slate-700 hover:bg-[#121d38] transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-slate-300" />
                Drucken
              </button>
            )}
          </>
        }
      />

      {/* Clean Map Scope & Overlay Bar */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-400">Einsatzebene:</span>
          <select
            value={incidentFilter}
            onChange={(e) => setIncidentFilter(e.target.value)}
            aria-label="Einsatzebene filtern"
            className="px-3 py-1.5 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 focus:outline-none focus:border-blue-500 max-w-full"
          >
            <option value="all">
              Alle Ebenen ({markers.length} Zeichen · {drawings.length} Skizzen)
            </option>
            <option value="infra">Nur Infrastruktur (Hydranten / BR)</option>
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.incidentNumber}: {inc.title.slice(0, 38)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHospitals((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              showHospitals
                ? 'bg-emerald-700 text-white border-emerald-500'
                : 'bg-[#060b16] text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <Hospital className="w-3.5 h-3.5" />
            Kliniken ({regionalHospitals.length})
          </button>

          <button
            type="button"
            onClick={() => setShowStations((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              showStations
                ? 'bg-blue-600 text-white border-blue-500'
                : 'bg-[#060b16] text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            {ownStationsButtonLabel} ({ownStations.length})
          </button>

          <button
            type="button"
            onClick={() => setShowSurroundingStations((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              showSurroundingStations
                ? 'bg-red-600 text-white border-red-500'
                : 'bg-[#060b16] text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            Umkreis 15 km ({surroundingStations.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setNewMapModalOpen(false);
              setResetConfirmOpen((o) => !o);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              resetConfirmOpen
                ? 'bg-red-600 text-white border-red-500'
                : 'bg-[#060b16] text-red-300 border-slate-800 hover:border-red-500/50 hover:bg-red-950/30'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Zurücksetzen
          </button>
        </div>
      </div>

      {/* Inline New Lagekarte Creator (automatically creates coupled Einsatznotiz) */}
      {newMapModalOpen && (
        <form
          onSubmit={(e) => void handleCreateLagekarteSubmit(e)}
          className="bg-[#0b1224] border border-blue-500/50 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-white">
              {isManv
                ? 'Neue MANV- / Rettungsdienst-Lage anlegen (erstellt automatisch eine gekoppelte Einsatzbericht-Notiz)'
                : 'Neue Lagekarte anlegen (erstellt automatisch eine gekoppelte Einsatzbericht-Notiz)'}
            </div>
            <button
              type="button"
              onClick={() => setNewMapModalOpen(false)}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              maxLength={140}
              value={newMapTitle}
              onChange={(e) => setNewMapTitle(e.target.value)}
              placeholder={
                isManv
                  ? 'Lagetitel (z. B. MANV 2 Busunfall BAB A20 AS Rostock-West)'
                  : 'Einsatz- / Lagetitel (z. B. VU B103 Kritzmow)'
              }
              className="px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <select
              value={newMapKeyword}
              onChange={(e) => setNewMapKeyword(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              {isManv && (
                <optgroup label="MANV & Rettungsdienstliche Großlagen">
                  {MANV_INCIDENT_KEYWORDS.map((kw) => (
                    <option key={kw} value={kw}>
                      {kw}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Allgemeine Einsatzstichworte">
                {INCIDENT_KEYWORDS.map((kw) => (
                  <option key={kw} value={kw}>
                    {kw}
                  </option>
                ))}
              </optgroup>
            </select>
            <input
              type="text"
              maxLength={180}
              value={newMapLocation}
              onChange={(e) => setNewMapLocation(e.target.value)}
              placeholder="Einsatzort / Straße / km (optional)"
              className="px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={creatingLagekarte}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {creatingLagekarte ? 'Erstelle Lagekarte...' : 'Lagekarte & Notiz starten'}
            </button>
          </div>
        </form>
      )}

      {/* Inline Lagekarte Reset Confirmation Bar */}
      {resetConfirmOpen && (
        <div className="bg-[#160b12] border border-red-500/50 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold text-red-200 flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-red-400 shrink-0" />
              Lagekarte zurücksetzen
            </div>
            <p className="text-xs text-slate-300">
              Aktive Auswahl:{' '}
              <span className="font-semibold text-white">
                {activeIncident
                  ? `Einsatznotiz ${activeIncident.incidentNumber} (${activeIncident.title})`
                  : incidentFilter === 'infra'
                    ? 'Nur allgemeine Infrastruktur'
                    : 'Alle Ebenen'}
              </span>{' '}
              · {deletableMarkerCount} löschbare Zeichen, {deletableDrawingCount} löschbare Skizzen.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resettingMap || deletableMarkerCount + deletableDrawingCount === 0}
              onClick={() => void handleResetMap(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {resettingMap ? 'Leere Lagekarte...' : 'Zeichen & Skizzen leeren'}
            </button>
            <button
              type="button"
              disabled={resettingMap}
              onClick={() => void handleResetMap(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-200 bg-[#0f1930] border border-blue-500/40 hover:bg-[#162544] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Nur Ansicht zurücksetzen
            </button>
            <button
              type="button"
              disabled={resettingMap}
              onClick={() => setResetConfirmOpen(false)}
              className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded-lg whitespace-nowrap"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {/* Auto-sync Live Toast */}
      {syncNotice && (
        <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-lg px-4 py-2.5 text-xs text-emerald-300 font-medium flex items-center justify-between gap-2">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-emerald-300 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Coupled Einsatznotiz Bar */}
      {activeIncident && (
        <div className="bg-[#0b1224] border border-blue-500/40 rounded-xl p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="font-mono-tabular font-semibold text-sky-300">
                  {activeIncident.incidentNumber}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-semibold text-white truncate">{activeIncident.title}</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-400 font-mono-tabular">
                  {filteredMarkers.length} Zeichen · {filteredDrawings.length} Skizzen automatisch
                  gekoppelt
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Automatik aktiv: Jedes Drag & Drop-Zeichen, jede Änderung, Positionsverschiebung und
                Skizze wird sofort mit Zeitstempel in diese Einsatznotiz geschrieben.
              </p>
            </div>

            {onOpenIncidentNote && (
              <button
                type="button"
                onClick={() => onOpenIncidentNote(activeIncident.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                Einsatznotiz öffnen
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => void handleQuickMeasureSubmit(e)}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="text"
              maxLength={300}
              value={quickMeasureText}
              onChange={(e) => setQuickMeasureText(e.target.value)}
              placeholder="Zusätzliche Maßnahme oder Lagemeldung direkt in Einsatznotiz protokollieren..."
              className="flex-1 px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loggingMeasure || !quickMeasureText.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-200 bg-[#0f1930] border border-blue-500/40 hover:bg-[#162544] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {loggingMeasure ? 'Speichere...' : 'In Notiz eintragen'}
            </button>
          </form>
        </div>
      )}

      {/* Live MANV Sichtungstafel (SK I–IV + Abtransport) */}
      {isManv && (
        <ManvTriageBar
          storageKey={`manv_triage_${activeTenant.id}_${incidentFilter}`}
          activeIncidentNumber={activeIncident?.incidentNumber}
          onLogTriageSummary={handleLogTriageSummary}
        />
      )}

      {/* Quick-Jump Hotspots (All Ämter, amtsfreie Städte, Gemeinden & Zielkrankenhäuser) */}
      <div className="bg-[#0b1224] border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-semibold text-blue-400 whitespace-nowrap shrink-0 mr-1">
          Schnellzugriff:
        </span>
        {isManv && (
          <>
            <button
              type="button"
              onClick={() =>
                setCameraTarget({
                  lat: activeTenant.centerLat,
                  lng: activeTenant.centerLng,
                  zoom: activeTenant.defaultZoom,
                  nonce: Date.now(),
                })
              }
              className="px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:text-white hover:bg-[#162342] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {activeTenant.shortName} (Gesamt)
            </button>
            {regionalHospitals.slice(0, 5).map((hosp) => (
              <button
                key={hosp.id}
                type="button"
                onClick={() => {
                  setShowHospitals(true);
                  setCameraTarget({
                    lat: hosp.lat,
                    lng: hosp.lng,
                    zoom: 14,
                    nonce: Date.now(),
                  });
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:text-white hover:bg-emerald-950/60 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                + {hosp.shortName} ({hosp.distanceKm.toFixed(0)} km)
              </button>
            ))}
          </>
        )}
        {!isManv && isWarnowWest ? (
          MAP_HOTSPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() =>
                setCameraTarget({
                  lat: spot.lat,
                  lng: spot.lng,
                  zoom: spot.zoom,
                  nonce: Date.now(),
                })
              }
              className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-[#162342] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {spot.label}
            </button>
          ))
        ) : !isManv ? (
          <>
            <button
              type="button"
              onClick={() =>
                setCameraTarget({
                  lat: activeTenant.centerLat,
                  lng: activeTenant.centerLng,
                  zoom: activeTenant.defaultZoom,
                  nonce: Date.now(),
                })
              }
              className="px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:text-white hover:bg-[#162342] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {activeTenant.name} (Gesamt)
            </button>
            {ownStations.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() =>
                  setCameraTarget({
                    lat: st.lat,
                    lng: st.lng,
                    zoom: 14,
                    nonce: Date.now(),
                  })
                }
                className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-[#162342] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                FW {st.shortName}
              </button>
            ))}
          </>
        ) : null}
      </div>

      {/* Main Tactical Workspace: Palette (Left) + Map Viewport (Center/Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: DV 102 Drag & Drop Tactical Symbols Palette + Full Vehicle/Partner Selector */}
        <aside className="xl:col-span-3 bg-[#0b1224] border border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-800 bg-[#080e1d]">
            <h2 className="text-sm font-bold text-white">
              {isManv ? 'MANV · KatS · MTF Zeichen' : 'Taktische Zeichen (DV 102)'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isManv
                ? 'RD, Katastrophenschutz, MTF-Teileinheiten & MANV-Räume per Drag & Drop setzen'
                : 'Auf die Karte ziehen (Drag & Drop) – wird automatisch im Bericht erfasst'}
            </p>
          </div>

          {/* Direct Draggable Vehicle / Partner Catalog Dropdown (FW, RD, KatS, Bestatter etc.) */}
          <div className="p-3 border-b border-slate-800 bg-[#080e1d]/90 space-y-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
              <Truck className="w-3.5 h-3.5 shrink-0" />
              Fahrzeug / Fachdienst (FW, RD, KatS, Bestatter)
            </label>
            <select
              value={selectedCatalogVehicle}
              onChange={(e) => setSelectedCatalogVehicle(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0f1930] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              {sortedTenantVehicles.length > 0 && (
                <optgroup label={`Fahrzeuge ${activeTenant.shortName}`}>
                  {sortedTenantVehicles.map((v) => {
                    const isBound = boundMap.has(v.id);
                    return (
                      <option key={`veh_${v.id}`} value={`veh::${v.id}`}>
                        {isBound ? '● [Im Einsatz gebunden] ' : ''}
                        {v.vehicleType}
                        {v.callSign ? ` · ${v.callSign}` : ''} ({getVehicleDepartmentLabel(v)})
                      </option>
                    );
                  })}
                </optgroup>
              )}
              {VEHICLE_TYPE_GROUPS.map((grp) => (
                <optgroup key={grp.group} label={grp.group}>
                  {grp.types.map((t) => (
                    <option key={`${grp.group}_${t}`} value={t}>
                      {t}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              draggable
              onDragStart={(e) => handlePaletteDragStart(e, catalogDragPayload)}
              onDragEnd={handlePaletteDragEnd}
              onClick={() => {
                setPenMode(false);
                setPlacingPayload(
                  placingPayload?.customLabel === catalogDragPayload.customLabel
                    ? null
                    : catalogDragPayload
                );
              }}
              className={`w-full text-left p-2 rounded-lg border flex items-center gap-2 transition-colors cursor-grab active:cursor-grabbing ${
                placingPayload?.customLabel === catalogDragPayload.customLabel
                  ? 'border-blue-500 bg-blue-500/20'
                  : isSelectedDropdownVehicleBound
                    ? 'border-amber-500/75 bg-amber-950/50 hover:bg-amber-950/70'
                    : 'border-blue-500/40 bg-[#0f1930] hover:bg-[#162544]'
              }`}
            >
              <GripVertical
                className={`w-3.5 h-3.5 shrink-0 ${
                  isSelectedDropdownVehicleBound ? 'text-amber-400' : 'text-sky-400'
                }`}
              />
              <div className="shrink-0 flex flex-col items-center">
                {selectedBrigadeVehicle?.callSign && (
                  <div
                    className={`mb-0.5 px-1 py-0.25 rounded border text-[9px] font-mono-tabular font-bold max-w-[100px] truncate ${
                      isSelectedDropdownVehicleBound
                        ? 'bg-amber-950 border-amber-400/80 text-amber-200'
                        : 'bg-[#071126] border-sky-400/70 text-sky-300'
                    }`}
                  >
                    {selectedBrigadeVehicle.callSign}
                  </div>
                )}
                <VehicleVisual
                  vehicleType={selectedBrigadeVehicle?.vehicleType || catalogBadgeText}
                  symbolType={catalogSymbolType}
                  imageUrl={selectedBrigadeVehicle?.imageUrl}
                  badgeText={catalogBadgeText}
                  size={34}
                  variant="list"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className={`text-xs font-semibold truncate ${
                    isSelectedDropdownVehicleBound ? 'text-amber-100' : 'text-white'
                  }`}
                >
                  {catalogDisplayTitle}
                </div>
                {isSelectedDropdownVehicleBound ? (
                  <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1 mt-0.5">
                    <Radio className="w-3 h-3 animate-pulse shrink-0" />
                    <span>Im Einsatz gebunden</span>
                  </div>
                ) : (
                  <div className="text-[10px] text-sky-300 truncate">
                    {selectedBrigadeVehicle?.callSign
                      ? `Funkkenner: ${selectedBrigadeVehicle.callSign}`
                      : 'Auf Karte ziehen oder klicken'}
                  </div>
                )}
              </div>
            </button>
          </div>

          {/* Quick Symbol Search across all DV 102, Buildings, Vehicles & Infrastructure */}
          <div className="px-2.5 pt-2.5 pb-1.5 bg-[#080e1d]/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={symbolSearch}
                onChange={(e) => setSymbolSearch(e.target.value)}
                placeholder="Zeichen suchen (Haus, LKW, E-Auto, Trafo...)"
                className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0f1930] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              {symbolSearch && (
                <button
                  type="button"
                  onClick={() => setSymbolSearch('')}
                  aria-label="Suche leeren"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Selector */}
          <div className="p-2.5 border-b border-slate-800 flex flex-wrap gap-1 bg-[#080e1d]/70">
            <button
              type="button"
              onClick={() => {
                setSymbolSearch('');
                setPaletteCategory('manv_flotte');
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                !trimmedSymbolSearch && paletteCategory === 'manv_flotte'
                  ? 'bg-rose-600 text-white'
                  : 'text-rose-300 hover:text-white hover:bg-[#131f3b]'
              }`}
            >
              RD / KatS / MTF ({MANV_VEHICLE_PRESETS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSymbolSearch('');
                setPaletteCategory('manv_struktur');
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                !trimmedSymbolSearch && paletteCategory === 'manv_struktur'
                  ? 'bg-rose-600 text-white'
                  : 'text-rose-300 hover:text-white hover:bg-[#131f3b]'
              }`}
            >
              MANV-Räume ({MANV_STRUCTURE_SYMBOL_TYPES.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSymbolSearch('');
                setPaletteCategory('amtsfahrzeuge');
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                !trimmedSymbolSearch && paletteCategory === 'amtsfahrzeuge'
                  ? 'bg-blue-600 text-white'
                  : 'text-sky-300 hover:text-white hover:bg-[#131f3b]'
              }`}
            >
              FW-Fahrzeuge ({vehicles.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSymbolSearch('');
                setPaletteCategory('fwdv100');
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                !trimmedSymbolSearch && paletteCategory === 'fwdv100'
                  ? 'bg-blue-600 text-white'
                  : 'text-amber-300 hover:text-white hover:bg-[#131f3b]'
              }`}
            >
              FwDV 100 ({commandStructures.length})
            </button>
            {(Object.keys(TACTICAL_CATEGORY_LABELS) as TacticalCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSymbolSearch('');
                  setPaletteCategory(cat);
                }}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  !trimmedSymbolSearch && paletteCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-[#131f3b]'
                }`}
              >
                {TACTICAL_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Sub-controls when MANV / KatS / MTF Fleet tab is active */}
          {!trimmedSymbolSearch && paletteCategory === 'manv_flotte' && (
            <div className="px-2.5 py-2 border-b border-slate-800 bg-[#080e1d]/80 space-y-1.5">
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#050914] border border-slate-800 rounded-md">
                {(['rettungsdienst', 'katschutz', 'mtf'] as ManvFleetCategory[]).map((cat) => {
                  const count = MANV_VEHICLE_PRESETS.filter((p) => p.category === cat).length;
                  const shortName =
                    cat === 'rettungsdienst' ? 'RD' : cat === 'katschutz' ? 'KatS / SEG' : 'MTF Bund';
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setManvFleetCategory(cat)}
                      className={`px-1.5 py-1 text-[10px] font-semibold rounded transition-colors truncate ${
                        manvFleetCategory === cat
                          ? cat === 'mtf'
                            ? 'bg-blue-600 text-white'
                            : cat === 'katschutz'
                              ? 'bg-orange-600 text-white'
                              : 'bg-rose-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {shortName} ({count})
                    </button>
                  );
                })}
              </div>
              <div className="relative">
                <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={manvFleetSearch}
                  onChange={(e) => setManvFleetSearch(e.target.value)}
                  placeholder="RTW, GW-San, KTW-B, MTF, Dekon-V..."
                  className="w-full pl-7 pr-6 py-1 text-[11px] border border-slate-700 rounded bg-[#0f1930] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                {manvFleetSearch && (
                  <button
                    type="button"
                    onClick={() => setManvFleetSearch('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Sub-controls when Vehicles tab is active */}
          {!trimmedSymbolSearch && paletteCategory === 'amtsfahrzeuge' && (
            <div className="px-2.5 py-2 border-b border-slate-800 bg-[#080e1d]/80 space-y-1.5">
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#050914] border border-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => setPaletteVehicleScope('tenant')}
                  className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors truncate ${
                    paletteVehicleScope === 'tenant'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {activeTenant.shortName} ({sortedTenantVehicles.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteVehicleScope('all')}
                  className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors truncate ${
                    paletteVehicleScope === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  LK Rostock ({vehicles.length})
                </button>
              </div>
              <div className="relative">
                <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={paletteVehicleSearch}
                  onChange={(e) => setPaletteVehicleSearch(e.target.value)}
                  placeholder="Feuerwehr, Funkruf, Typ filtern..."
                  className="w-full pl-7 pr-6 py-1 text-[11px] border border-slate-700 rounded bg-[#0f1930] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                {paletteVehicleSearch && (
                  <button
                    type="button"
                    onClick={() => setPaletteVehicleSearch('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Draggable Symbol List */}
          <div className="p-3 space-y-1.5 flex-1 overflow-y-auto max-h-[380px] xl:max-h-[430px]">
            {!trimmedSymbolSearch && paletteCategory === 'manv_flotte' ? (
              groupedManvPresets.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-700 bg-[#080e1d]/70 text-center space-y-1">
                  <div className="text-xs font-semibold text-slate-300">
                    Kein Fahrzeug für „{manvFleetSearch}“ gefunden
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Suche leeren oder zwischen RD, KatS und MTF wechseln.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {groupedManvPresets.map(([subGroup, items]) => (
                    <div key={subGroup} className="space-y-1.5">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {subGroup}
                      </div>
                      {items.map((preset) => {
                        const payload = buildManvPresetPayload(preset);
                        const isSelected = placingPayload?.customLabel === payload.customLabel;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            draggable
                            onDragStart={(e) => handlePaletteDragStart(e, payload)}
                            onDragEnd={handlePaletteDragEnd}
                            onClick={() => {
                              setPenMode(false);
                              setPlacingPayload(isSelected ? null : payload);
                            }}
                            className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-2.5 transition-colors cursor-grab active:cursor-grabbing ${
                              isSelected
                                ? 'border-blue-500 bg-blue-500/15'
                                : 'border-slate-800 bg-[#0f1930]/70 hover:border-blue-500/50 hover:bg-[#142240]'
                            }`}
                          >
                            <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <div className="shrink-0">
                              <TacticalSymbolSvg
                                symbolType={preset.symbolType}
                                badgeText={preset.shortLabel}
                                size={36}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-white truncate">
                                {preset.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {preset.description}
                              </div>
                              {preset.capacityNote && (
                                <div className="text-[10px] font-mono-tabular text-sky-300 truncate mt-0.5">
                                  {preset.capacityNote}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )
            ) : !trimmedSymbolSearch && paletteCategory === 'amtsfahrzeuge' ? (
              paletteVehicles.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-700 bg-[#080e1d]/70 text-center space-y-1">
                  <div className="text-xs font-semibold text-slate-300">
                    Keine passenden Fahrzeuge gefunden
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Suchbegriff anpassen oder auf „LK Rostock“ umschalten.
                  </p>
                </div>
              ) : (
                <>
                  {paletteVehicles.slice(0, 50).map((v) => {
                    const payload = buildBrigadeVehiclePayload(v);
                    const symType = payload.symbol.type;
                    const isSelected = placingPayload?.customNotes === payload.customNotes;
                    const isBound = boundMap.has(v.id);
                    const deptLabel = getVehicleDepartmentLabel(v);
                    return (
                      <button
                        key={`amt_veh_${v.id}`}
                        type="button"
                        draggable
                        onDragStart={(e) => handlePaletteDragStart(e, payload)}
                        onDragEnd={handlePaletteDragEnd}
                        onClick={() => {
                          setPenMode(false);
                          setPlacingPayload(isSelected ? null : payload);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-2.5 transition-colors cursor-grab active:cursor-grabbing ${
                          isSelected
                            ? 'border-blue-500 bg-blue-500/15'
                            : isBound
                              ? 'border-amber-500/75 bg-amber-950/50 hover:bg-amber-950/70'
                              : 'border-slate-800 bg-[#0f1930]/70 hover:border-blue-500/50 hover:bg-[#142240]'
                        }`}
                      >
                        <GripVertical
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isBound ? 'text-amber-400' : 'text-sky-400'
                          }`}
                        />
                        <div className="shrink-0 flex flex-col items-center">
                          {v.callSign && (
                            <div
                              className={`mb-0.5 px-1 py-0.25 rounded border text-[9px] font-mono-tabular font-bold max-w-[105px] truncate ${
                                isBound
                                  ? 'bg-amber-950 border-amber-400/80 text-amber-200'
                                  : 'bg-[#071126] border-sky-400/70 text-sky-300'
                              }`}
                            >
                              {v.callSign}
                            </div>
                          )}
                          <VehicleVisual
                            vehicleType={v.vehicleType}
                            symbolType={symType}
                            imageUrl={v.imageUrl}
                            badgeText={v.vehicleType}
                            size={34}
                            variant="list"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <div
                              className={`text-xs font-semibold truncate ${
                                isBound ? 'text-amber-100' : 'text-white'
                              }`}
                            >
                              {v.vehicleType}
                            </div>
                            {v.waterLiters > 0 && (
                              <span className="text-[10px] font-mono-tabular text-sky-300 shrink-0">
                                {v.waterLiters.toLocaleString('de-DE')} L
                              </span>
                            )}
                          </div>
                          {v.callSign && (
                            <div
                              className={`text-[11px] font-mono-tabular truncate ${
                                isBound ? 'text-amber-300 font-semibold' : 'text-sky-300'
                              }`}
                            >
                              {v.callSign}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-400 truncate">
                            {deptLabel}
                            {v.buildYear ? ` · ${v.buildYear}` : ''}
                          </div>
                          {isBound && (
                            <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                              <Radio className="w-3 h-3 animate-pulse shrink-0" />
                              <span>Im Einsatz gebunden</span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  {paletteVehicles.length > 50 && (
                    <div className="px-2 py-2 text-center text-[11px] text-slate-400">
                      Zeige 50 von {paletteVehicles.length} Fahrzeugen — Suche oben zum Eingrenzen
                      nutzen.
                    </div>
                  )}
                </>
              )
            ) : !trimmedSymbolSearch && paletteCategory === 'fwdv100' ? (
              commandStructures.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-700 bg-[#080e1d]/70 text-center space-y-1">
                  <div className="text-xs font-semibold text-slate-300">
                    Noch keine Abschnitte, BR oder Schadenskonten
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Legen Sie unter „Führung (FwDV 100)“ Abschnitte, Bereitstellungsräume oder
                    Schadenskonten an, um sie hier direkt auf die Lagekarte zu ziehen.
                  </p>
                </div>
              ) : (
                commandStructures.map((st) => {
                  const payload = buildStructurePayload(st);
                  const symType = payload.symbol.type;
                  const isSelected = placingPayload?.customLabel === payload.customLabel;
                  return (
                    <button
                      key={`fwdv_st_${st.id}`}
                      type="button"
                      draggable
                      onDragStart={(e) => handlePaletteDragStart(e, payload)}
                      onDragEnd={handlePaletteDragEnd}
                      onClick={() => {
                        setPenMode(false);
                        setPlacingPayload(isSelected ? null : payload);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-2.5 transition-colors cursor-grab active:cursor-grabbing ${
                        isSelected
                          ? 'border-blue-500 bg-blue-500/15'
                          : 'border-slate-800 bg-[#0f1930]/70 hover:border-amber-500/50 hover:bg-[#142240]'
                      }`}
                    >
                      <GripVertical className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <div className="shrink-0">
                        <TacticalSymbolSvg symbolType={symType} size={34} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {st.code} – {st.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {st.leader ? `Führung: ${st.leader}` : st.location || st.mission || 'FwDV 100 Struktur'}
                        </div>
                        {st.radioChannel && (
                          <div className="text-[10px] font-mono-tabular text-sky-300 truncate">
                            Funk: {st.radioChannel}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )
            ) : paletteSymbols.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-700 bg-[#080e1d]/70 text-center space-y-1">
                <div className="text-xs font-semibold text-slate-300">
                  Kein Symbol für „{symbolSearch}“ gefunden
                </div>
                <p className="text-[11px] text-slate-400">
                  Versuche z. B. Wohnhaus, Halle, PKW, E-Auto, LKW, Brücke, Trafo oder Hydrant.
                </p>
              </div>
            ) : (
              paletteSymbols.map((sym) => {
                const isSelected =
                  placingPayload?.symbol.type === sym.type && !placingPayload?.customLabel;
                return (
                  <button
                    key={sym.type}
                    type="button"
                    draggable
                    onDragStart={(e) => handlePaletteDragStart(e, { symbol: sym })}
                    onDragEnd={handlePaletteDragEnd}
                    onClick={() => {
                      setPenMode(false);
                      setPlacingPayload(isSelected ? null : { symbol: sym });
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-2.5 transition-colors cursor-grab active:cursor-grabbing ${
                      isSelected
                        ? 'border-blue-500 bg-blue-500/15'
                        : 'border-slate-800 bg-[#0f1930]/70 hover:border-blue-500/50 hover:bg-[#142240]'
                    }`}
                  >
                    <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <div className="shrink-0">
                      <TacticalSymbolSvg symbolType={sym.type} size={34} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">{sym.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">{sym.description}</div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Placement Scope Selector */}
          <div className="p-3.5 border-t border-slate-800 bg-[#080e1d] space-y-2">
            <label className="block text-[11px] font-semibold text-slate-400">
              Sichtbarkeit neuer Zeichen & Linien
            </label>
            <select
              value={placementScope}
              onChange={(e) => setPlacementScope(e.target.value as WorkScope)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0f1930] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="amt">Amtsverbund (Alle 7 Wehren)</option>
              <option value="brigade">Autark (Nur eigene Wehr)</option>
            </select>
          </div>
        </aside>

        {/* Center/Right: Interactive Google Maps Viewport + Pen Drawing Toolbar */}
        <div className="xl:col-span-9 flex flex-col gap-4">
          <div className="bg-[#0b1224] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
            {/* Map Top Toolbar: Map Type + Multi-Color Pen Studio */}
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#080e1d]">
              {/* Left: Surface Mode Switcher (Google Maps vs. Weißes Blatt) + Layer Options */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex items-center p-0.5 bg-[#0f1930] border border-blue-500/40 rounded-lg">
                  <button
                    type="button"
                    onClick={() => handleSwitchSurfaceMode('map')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      surfaceMode === 'map'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    Google Maps
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchSurfaceMode('whiteboard')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      surfaceMode === 'whiteboard'
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Weißes Blatt
                  </button>
                </div>

                {surfaceMode === 'map' ? (
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-400 shrink-0 hidden sm:block" />
                    <div className="inline-flex items-center p-0.5 bg-[#0f1930] border border-slate-800 rounded-lg">
                      {(
                        [
                          ['hybrid', 'Hybrid'],
                          ['roadmap', 'Karte'],
                          ['satellite', 'Satellit'],
                          ['terrain', 'Gelände'],
                        ] as const
                      ).map(([type, label]) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setMapTypeId(type)}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                            mapTypeId === type
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowWhiteboardGrid((g) => !g)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      showWhiteboardGrid
                        ? 'bg-sky-500/20 text-sky-200 border-sky-500/50'
                        : 'bg-[#0f1930] text-slate-300 border-slate-700 hover:text-white'
                    }`}
                  >
                    <Grid3X3 className="w-3.5 h-3.5" />
                    {showWhiteboardGrid ? 'Punkte-Muster: An' : 'Reinweiß'}
                  </button>
                )}
              </div>

              {/* Right: Pen Tool, Color Palette, Width & Undo/Clear */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center p-0.5 bg-[#0f1930] border border-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPenMode(false)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      !penMode ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" />
                    Karte / Ziehen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlacingPayload(null);
                      setPenMode(true);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      penMode ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    Stift
                  </button>
                </div>

                <div
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0f1930] border border-slate-800"
                  role="group"
                  aria-label="Stiftfarbe wählen"
                >
                  {DRAWING_COLORS.map((c) => {
                    const active = penColor === c.hex && penMode;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => {
                          setPenColor(c.hex);
                          setPlacingPayload(null);
                          setPenMode(true);
                        }}
                        title={`${c.label} · ${c.hint}`}
                        aria-label={`Stiftfarbe ${c.label}`}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          active
                            ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-[#0f1930] scale-110'
                            : 'hover:scale-110 border border-slate-600'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    );
                  })}
                </div>

                {penMode && (
                  <div className="inline-flex items-center p-0.5 bg-[#0f1930] border border-slate-800 rounded-lg">
                    {PEN_WIDTHS.map((w) => (
                      <button
                        key={w.value}
                        type="button"
                        onClick={() => setPenWidth(w.value)}
                        className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                          penWidth === w.value
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                )}

                {deletableDrawingCount > 0 && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={savingDrawing}
                      onClick={() => void handleUndoLastDrawing()}
                      title="Letzten Strich rückgängig machen"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-[#0f1930] hover:bg-[#162342] border border-slate-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Rückgängig
                    </button>
                    <button
                      type="button"
                      disabled={savingDrawing}
                      onClick={() => void handleClearVisibleDrawings()}
                      title="Alle eigenen/sichtbaren Zeichnungen entfernen"
                      className="p-1.5 text-slate-400 hover:text-red-400 bg-[#0f1930] border border-slate-700 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Active Mode Hint Bar */}
            {(placingPayload || penMode || isDragOverMap) && (
              <div className="px-4 py-2 bg-blue-950/60 border-b border-blue-500/30 flex items-center justify-between gap-3 text-xs">
                {isDragOverMap ? (
                  <span className="font-semibold text-sky-300">
                    Loslassen zum Einfügen – Position und Details werden automatisch in der
                    Einsatznotiz hinterlegt.
                  </span>
                ) : penMode ? (
                  <div className="flex items-center gap-2 text-sky-300 font-medium">
                    <PenTool className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Zeichenstift aktiv ({DRAWING_COLORS.find((c) => c.hex === penColor)?.label}) ·
                      Skizzen werden automatisch in der Einsatznotiz vermerkt.
                    </span>
                  </div>
                ) : placingPayload ? (
                  <div className="flex items-center gap-2 text-sky-300 font-semibold">
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Klick-Platzierung: Auf die Karte klicken für „
                      {placingPayload.customLabel || placingPayload.symbol.label}“
                    </span>
                  </div>
                ) : null}

                {(placingPayload || penMode) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlacingPayload(null);
                      setPenMode(false);
                    }}
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0"
                  >
                    Beenden
                  </button>
                )}
              </div>
            )}

            {/* Map Legend Bar */}
            <div className="px-4 py-1.5 bg-[#070d1d] border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              {surfaceMode === 'whiteboard' ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-sky-300">
                    Taktiktafel „Weißes Blatt“ aktiv
                  </span>
                  <span>
                    Gebäude, Fahrzeuge, Infrastruktur & DV-102-Zeichen frei platzieren oder mit dem
                    Stift skizzieren.
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 border border-white/80" />
                    <span>{activeTenant.name} (eigene Wehren)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-white/80" />
                    <span>Nachbar-Feuerwehren im 15-km-Umkreis</span>
                  </span>
                  {showHospitals && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white/80" />
                      <span>Zielkrankenhäuser / Kliniken</span>
                    </span>
                  )}
                </div>
              )}
              <span className="text-slate-500">
                Mauszeiger über Zeichen bewegen für Details · Klick auf Zeichen zum Bearbeiten /
                Drehen
              </span>
            </div>

            {/* Map Canvas with Drag & Drop Dropzone + Pen SVG Overlay (Explicit Height) */}
            <div
              ref={mapContainerRef}
              onDragOver={handleMapDragOver}
              onDragLeave={handleMapDragLeave}
              onDrop={(e) => void handleMapDrop(e)}
              className={`relative w-full h-[600px] transition-shadow ${
                isDragOverMap ? 'ring-2 ring-inset ring-blue-400' : ''
              }`}
            >
              {surfaceMode === 'whiteboard' || !GOOGLE_MAPS_API_KEY || useFreeMapEngine ? (
                <LeafletTacticalMapCanvas
                  surfaceMode={surfaceMode}
                  showWhiteboardGrid={showWhiteboardGrid}
                  mapTypeId={mapTypeId}
                  initialCenter={[activeTenant.centerLat, activeTenant.centerLng]}
                  initialZoom={activeTenant.defaultZoom}
                  penMode={penMode}
                  cameraTarget={cameraTarget}
                  pixelToLatLngRef={pixelToLatLngRef}
                  drawings={filteredDrawings}
                  selectedDrawingId={selectedDrawingId}
                  markers={filteredMarkers}
                  vehicles={vehicles}
                  selectedMarkerId={selectedMarkerId}
                  ownStations={ownStations}
                  surroundingStations={surroundingStations}
                  showStations={surfaceMode === 'whiteboard' ? false : showStations}
                  showSurroundingStations={
                    surfaceMode === 'whiteboard' ? false : showSurroundingStations
                  }
                  hospitals={regionalHospitals}
                  showHospitals={surfaceMode === 'whiteboard' ? false : showHospitals}
                  onMapClickCoords={(lat, lng) => {
                    if (penMode || !placingPayload) return;
                    void placePayloadAtCoords(placingPayload, lat, lng);
                  }}
                  onSelectDrawing={handleSelectDrawing}
                  onSelectMarker={openMarkerInspector}
                  onMoveMarker={(m, lat, lng) => void moveMarkerToCoords(m, lat, lng)}
                />
              ) : (
                <APIProvider
                  apiKey={GOOGLE_MAPS_API_KEY}
                  language="de"
                  region="DE"
                  libraries={['marker']}
                  onError={() => setUseFreeMapEngine(true)}
                >
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    defaultCenter={{ lat: activeTenant.centerLat, lng: activeTenant.centerLng }}
                    defaultZoom={activeTenant.defaultZoom}
                    mapTypeId={mapTypeId}
                    gestureHandling={penMode ? 'none' : 'greedy'}
                    streetViewControl={false}
                    mapTypeControl={false}
                    onClick={handleMapClick}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <CameraController target={cameraTarget} />
                    <MapProjectionBridge converterRef={pixelToLatLngRef} />
                    <MapDrawingsLayer
                      drawings={filteredDrawings}
                      selectedDrawingId={selectedDrawingId}
                      penMode={penMode}
                      onSelectDrawing={handleSelectDrawing}
                    />

                    {/* Surrounding Fire Stations within 15 km of active tenant (RED, Hover-Only Tooltip) */}
                    {showSurroundingStations &&
                      surroundingStations.map((ext) => {
                        const stationKey = `ext_${ext.id}`;
                        const isHovered = hoveredStationKey === stationKey;
                        return (
                          <AdvancedMarker
                            key={stationKey}
                            position={{ lat: ext.lat, lng: ext.lng }}
                            zIndex={isHovered ? 120 : 12}
                          >
                            <div
                              onMouseEnter={() => setHoveredStationKey(stationKey)}
                              onMouseLeave={() =>
                                setHoveredStationKey((cur) => (cur === stationKey ? null : cur))
                              }
                              className="relative flex flex-col items-center cursor-default"
                            >
                              {isHovered && (
                                <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-60 p-2.5 rounded-lg bg-[#080e1d]/95 border border-red-500/80 shadow-xl text-left z-50">
                                  <div className="text-xs font-bold text-red-300 leading-snug">
                                    {ext.name}
                                  </div>
                                  <div className="text-[11px] text-slate-200 mt-1">
                                    {ext.address}
                                  </div>
                                  <div className="text-[10px] text-slate-400 mt-1 font-mono-tabular">
                                    {ext.tenantName} · ca. {ext.distanceKm.toFixed(1)} km entfernt
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono-tabular mt-0.5">
                                    {ext.lat.toFixed(5)}, {ext.lng.toFixed(5)}
                                  </div>
                                </div>
                              )}
                              <div className="px-2 py-0.5 rounded bg-[#220a0d]/95 text-red-200 text-[10px] font-bold tracking-tight border border-red-500 shadow-sm whitespace-nowrap">
                                {ext.stationType === 'BF' ? ext.shortName : `FW ${ext.shortName}`}
                              </div>
                              <div className="w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white shadow-sm -mt-0.5" />
                            </div>
                          </AdvancedMarker>
                        );
                      })}

                    {/* Active Tenant Fire Stations (BLUE, Hover-Only Tooltip) */}
                    {showStations &&
                      ownStations.map((station) => {
                        const stationKey = `amt_${station.id}`;
                        const isHovered = hoveredStationKey === stationKey;
                        return (
                          <AdvancedMarker
                            key={stationKey}
                            position={{ lat: station.lat, lng: station.lng }}
                            zIndex={isHovered ? 130 : 25}
                          >
                            <div
                              onMouseEnter={() => setHoveredStationKey(stationKey)}
                              onMouseLeave={() =>
                                setHoveredStationKey((cur) => (cur === stationKey ? null : cur))
                              }
                              className="relative flex flex-col items-center cursor-default"
                            >
                              {isHovered && (
                                <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 p-2.5 rounded-lg bg-[#080e1d]/95 border border-blue-500 shadow-xl text-left z-50">
                                  <div className="text-xs font-bold text-sky-300 leading-snug">
                                    {station.name}
                                  </div>
                                  <div className="text-[11px] text-slate-200 mt-1">
                                    {station.address}
                                  </div>
                                  <div className="text-[11px] text-slate-300 font-mono-tabular mt-1">
                                    Funk: {station.radioPrefix}
                                  </div>
                                  {station.keyRisks && station.keyRisks.length > 0 && (
                                    <div className="text-[10px] text-slate-400 mt-1">
                                      Schwerpunkte: {station.keyRisks.join(', ')}
                                    </div>
                                  )}
                                </div>
                              )}
                              <div className="px-2 py-0.5 rounded bg-[#080e1d] text-sky-300 text-[10px] font-bold tracking-tight border border-blue-500 shadow-sm whitespace-nowrap">
                                {station.stationType === 'BF'
                                  ? station.shortName
                                  : `FW ${station.shortName}`}
                              </div>
                              <div className="w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-white shadow-sm -mt-0.5" />
                            </div>
                          </AdvancedMarker>
                        );
                      })}

                    {/* Regional Zielkrankenhäuser / Hospitals (GREEN, Hover-Only Tooltip) */}
                    {showHospitals &&
                      regionalHospitals.map((hosp) => {
                        const hospKey = `hosp_${hosp.id}`;
                        const isHovered = hoveredStationKey === hospKey;
                        return (
                          <AdvancedMarker
                            key={hospKey}
                            position={{ lat: hosp.lat, lng: hosp.lng }}
                            zIndex={isHovered ? 135 : 28}
                          >
                            <div
                              onMouseEnter={() => setHoveredStationKey(hospKey)}
                              onMouseLeave={() =>
                                setHoveredStationKey((cur) => (cur === hospKey ? null : cur))
                              }
                              className="relative flex flex-col items-center cursor-default"
                            >
                              {isHovered && (
                                <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 p-2.5 rounded-lg bg-[#052e16]/95 border border-emerald-500 shadow-xl text-left z-50">
                                  <div className="text-xs font-bold text-emerald-300 leading-snug">
                                    {hosp.name}
                                  </div>
                                  <div className="text-[11px] text-slate-100 mt-1">
                                    {hosp.level}
                                  </div>
                                  <div className="text-[11px] text-slate-300 mt-0.5">
                                    {hosp.address}
                                  </div>
                                  <div className="text-[10px] text-slate-400 mt-1">
                                    {hosp.specialties.join(' · ')}
                                  </div>
                                  <div className="text-[10px] text-sky-300 font-mono-tabular mt-1">
                                    ca. {hosp.distanceKm.toFixed(1)} km ·{' '}
                                    {hosp.hasHeliport ? 'RTH-Landeplatz' : 'Bodengebunden'}
                                  </div>
                                </div>
                              )}
                              <div className="px-2 py-0.5 rounded bg-[#052e16]/95 text-emerald-300 text-[10px] font-bold tracking-tight border border-emerald-500 shadow-sm whitespace-nowrap">
                                + {hosp.shortName}
                              </div>
                              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white shadow-sm -mt-0.5" />
                            </div>
                          </AdvancedMarker>
                        );
                      })}

                    {/* Placed DIN / DV 102 Tactical Markers & Custom Vehicle Graphics (Draggable + Hover-Only Tooltip) */}
                    {filteredMarkers.map((m) => {
                      const isHovered = hoveredMarkerId === m.id;
                      const isSelected = selectedMarkerId === m.id;
                      const matchedVehicle = markerVehicleMap.get(m.id);
                      const rawCallSign = (m.callSign || '').trim();
                      const matchesKnownVehicle =
                        Boolean(matchedVehicle) ||
                        (rawCallSign.length > 0 &&
                          vehicles.some(
                            (v) => v.callSign.trim().toLowerCase() === rawCallSign.toLowerCase()
                          ));
                      const displayCallSign =
                        rawCallSign &&
                        (matchesKnownVehicle ||
                          rawCallSign.toLowerCase() !== m.label.trim().toLowerCase())
                          ? rawCallSign
                          : '';
                      let bottomLabel = m.label;
                      if (displayCallSign) {
                        const stripped = m.label
                          .replace(` · ${displayCallSign}`, '')
                          .replace(` (${displayCallSign})`, '')
                          .trim();
                        if (stripped) bottomLabel = stripped;
                      }
                      return (
                        <AdvancedMarker
                          key={m.id}
                          position={{ lat: m.lat, lng: m.lng }}
                          draggable={!penMode}
                          zIndex={isHovered ? 200 : isSelected ? 90 : 40}
                          onClick={() => openMarkerInspector(m)}
                          onDragEnd={(ev) => void handleMarkerDragEnd(m, ev)}
                        >
                          <div
                            onMouseEnter={() => setHoveredMarkerId(m.id)}
                            onMouseLeave={() =>
                              setHoveredMarkerId((cur) => (cur === m.id ? null : cur))
                            }
                            className="relative flex flex-col items-center cursor-grab active:cursor-grabbing group"
                          >
                            {/* Hover-only Detail Card */}
                            {isHovered && (
                              <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 p-2.5 rounded-lg bg-[#080e1d]/95 border border-blue-500/80 shadow-xl text-left z-50">
                                {displayCallSign && (
                                  <div className="text-[11px] font-mono-tabular font-bold text-sky-300 mb-0.5">
                                    Funkkenner: {displayCallSign}
                                  </div>
                                )}
                                <div className="text-xs font-bold text-white leading-snug">
                                  {bottomLabel}
                                </div>
                                <div className="text-[11px] text-slate-300 mt-0.5">
                                  {getTacticalSymbol(m.symbolType).label}
                                </div>
                                {stripVehicleIdTag(m.notes) && (
                                  <div className="text-[11px] text-slate-300 mt-1 leading-snug">
                                    {stripVehicleIdTag(m.notes)}
                                  </div>
                                )}
                                <div className="text-[10px] text-slate-400 font-mono-tabular mt-1">
                                  {m.lat.toFixed(5)}, {m.lng.toFixed(5)} ·{' '}
                                  {m.scope === 'amt'
                                    ? 'Amtsverbund'
                                    : getBrigadeById(m.brigadeId).shortName}
                                </div>
                              </div>
                            )}

                            {/* Funkkenner directly ABOVE the Vehicle Graphic / Tactical Symbol */}
                            {displayCallSign && (
                              <div
                                className={`mb-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold border shadow-sm whitespace-nowrap max-w-[180px] truncate ${
                                  isSelected
                                    ? 'bg-sky-500 text-slate-950 border-white'
                                    : 'bg-[#071126]/95 text-sky-300 border-sky-400/80'
                                }`}
                              >
                                {displayCallSign}
                              </div>
                            )}

                            <div
                              className={`transition-transform ${
                                isSelected ? 'scale-110' : 'group-hover:scale-105'
                              }`}
                            >
                              <VehicleVisual
                                vehicleType={matchedVehicle?.vehicleType || m.label}
                                symbolType={m.symbolType}
                                imageUrl={matchedVehicle?.imageUrl}
                                badgeText={m.label}
                                size={42}
                                rotation={m.rotation}
                                variant="map"
                              />
                            </div>
                            <div
                              className={`mt-0.5 px-1.5 py-0.5 rounded text-white text-[10px] font-semibold border shadow-sm whitespace-nowrap max-w-[155px] truncate ${
                                isSelected
                                  ? 'bg-blue-700 border-sky-300'
                                  : 'bg-[#080e1d]/95 border-blue-500/60'
                              }`}
                            >
                              {bottomLabel}
                            </div>
                          </div>
                        </AdvancedMarker>
                      );
                    })}
                  </GoogleMap>
                </APIProvider>
              )}

              {/* Freehand Pen Drawing SVG Capture Overlay */}
              {penMode && (
                <svg
                  className="absolute inset-0 z-20 w-full h-full cursor-crosshair touch-none"
                  onPointerDown={handlePenPointerDown}
                  onPointerMove={handlePenPointerMove}
                  onPointerUp={() => void finishPenStroke()}
                  onPointerCancel={() => void finishPenStroke()}
                >
                  {liveScreenPoints.length >= 2 && (
                    <polyline
                      points={liveSvgPolylinePoints}
                      fill="none"
                      stroke={penColor}
                      strokeWidth={penWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity={0.95}
                    />
                  )}
                </svg>
              )}

              {/* Visual Drop Overlay during HTML5 Drag from Palette */}
              {isDragOverMap && (
                <div className="pointer-events-none absolute inset-0 z-30 bg-blue-500/10 border-2 border-dashed border-blue-400 flex items-end justify-center p-5">
                  <div className="px-4 py-2 rounded-lg bg-[#080e1d]/95 border border-blue-500 text-xs font-semibold text-sky-300 shadow-lg">
                    Hier loslassen – wird direkt auf Karte gesetzt und in die Einsatznotiz eingetragen
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Selected Drawing Inspector Bar */}
          {selectedDrawing && (
            <div className="bg-[#0b1224] border border-blue-500/40 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="w-4 h-4 rounded-full border border-slate-600 shrink-0"
                  style={{ backgroundColor: selectedDrawing.color }}
                />
                <div className="text-xs">
                  <div className="font-semibold text-white">
                    Markierte Zeichnung: {selectedDrawing.label || 'Freihandlinie'}
                  </div>
                  <div className="text-slate-400 font-mono-tabular">
                    {selectedDrawing.points.length} Punkte · Stärke {selectedDrawing.strokeWeight}px ·{' '}
                    {selectedDrawing.scope === 'amt'
                      ? 'Amtsverbund'
                      : getBrigadeById(selectedDrawing.brigadeId).shortName}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canDeleteDrawing(selectedDrawing) && (
                  <button
                    type="button"
                    disabled={savingDrawing}
                    onClick={() => void handleDeleteDrawing(selectedDrawing.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-500/40 hover:bg-red-500/25 rounded-lg whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Linie entfernen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedDrawingId(null)}
                  className="p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Selected Marker Editor Panel */}
          {selectedMarker && (
            <form
              onSubmit={handleSaveMarker}
              className="bg-[#0b1224] border border-slate-800 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-center shrink-0">
                    {editCallSign.trim() && (
                      <div className="mb-0.5 px-1.5 py-0.25 rounded bg-[#071126] border border-sky-400/75 text-[10px] font-mono-tabular font-bold text-sky-300 max-w-[150px] truncate">
                        {editCallSign.trim()}
                      </div>
                    )}
                    <VehicleVisual
                      vehicleType={selectedMarkerVehicle?.vehicleType || editLabel}
                      symbolType={selectedMarker.symbolType}
                      imageUrl={selectedMarkerVehicle?.imageUrl}
                      badgeText={editLabel}
                      size={36}
                      rotation={editRotation}
                      variant="list"
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Taktisches Zeichen bearbeiten
                    </h3>
                    <div className="text-xs text-slate-400 font-mono-tabular">
                      {getTacticalSymbol(selectedMarker.symbolType).label} ·{' '}
                      {selectedMarker.lat.toFixed(5)}, {selectedMarker.lng.toFixed(5)}
                      {selectedMarkerIncident
                        ? ` · Gekoppelt mit ${selectedMarkerIncident.incidentNumber}`
                        : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMarkerId(null)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Bezeichnung auf Karte
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Funkkenner / Funkrufname
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editCallSign}
                    onChange={(e) => setEditCallSign(e.target.value)}
                    placeholder="z. B. Florian Rostock 16/44-01"
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sichtbarkeit
                  </label>
                  <select
                    value={editScope}
                    onChange={(e) => setEditScope(e.target.value as WorkScope)}
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="amt">Amtsverbund (Alle Wehren)</option>
                    <option value="brigade">Autark (Nur eigene Wehr)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5 text-blue-400" />
                    Ausrichtung ({editRotation}°)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={15}
                    value={editRotation}
                    onChange={(e) => setEditRotation(Number(e.target.value))}
                    className="w-full accent-blue-500 mt-2"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Taktische Notiz (wird beim Speichern automatisch in die Einsatznotiz übernommen)
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#080e1d] text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canDeleteSelected && (
                    <button
                      type="button"
                      disabled={savingMarker}
                      onClick={() => void handleDeleteMarker(selectedMarker.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-500/40 hover:bg-red-500/25 rounded-lg whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Entfernen
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingMarker}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Speichern & in Notiz übernehmen
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
