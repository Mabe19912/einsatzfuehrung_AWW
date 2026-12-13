import {
  HydrantCategory,
  HydrantFeature,
  LocalBrigadeId,
  MunicipalityMapConfig,
  TenantConfig,
} from '../types';
import { DEFAULT_TENANT_ID, getDefaultTenant } from './tenants';
import { getStationsForTenant } from './fireStationsCatalog';

export interface TenantHydrantAreaConfig extends Omit<MunicipalityMapConfig, 'id'> {
  id: string;
}

export const AMT_WARNOW_WEST_BBOX = {
  south: 53.972,
  west: 11.976,
  north: 54.178,
  east: 12.168,
};

export interface HydrantBbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export function getTenantHydrantBbox(tenant: TenantConfig): HydrantBbox {
  if (tenant.id === DEFAULT_TENANT_ID) {
    return AMT_WARNOW_WEST_BBOX;
  }
  const latSpan =
    tenant.type === 'stadt' ? 0.065 : tenant.type === 'gemeinde' ? 0.055 : 0.095;
  const lngSpan =
    tenant.type === 'stadt' ? 0.105 : tenant.type === 'gemeinde' ? 0.09 : 0.145;

  let south = tenant.centerLat - latSpan;
  let north = tenant.centerLat + latSpan;
  let west = tenant.centerLng - lngSpan;
  let east = tenant.centerLng + lngSpan;

  const { ownStations } = getStationsForTenant(tenant, 15);
  if (ownStations.length > 0) {
    const padLat = 0.028;
    const padLng = 0.044;
    for (const st of ownStations) {
      south = Math.min(south, st.lat - padLat);
      north = Math.max(north, st.lat + padLat);
      west = Math.min(west, st.lng - padLng);
      east = Math.max(east, st.lng + padLng);
    }
  }

  return {
    south: Number(south.toFixed(5)),
    west: Number(west.toFixed(5)),
    north: Number(north.toFixed(5)),
    east: Number(east.toFixed(5)),
  };
}

/**
 * Builds the identical municipality / station map card configs for ANY Amt,
 * amtsfreie Stadt, or amtsfreie Gemeinde (using the exact handcrafted configs
 * for Amt Warnow-West and station-derived area configs for all other tenants).
 */
export function getAreaConfigsForTenant(tenant: TenantConfig): TenantHydrantAreaConfig[] {
  if (tenant.id === DEFAULT_TENANT_ID) {
    return MUNICIPALITY_MAP_CONFIGS;
  }

  const { ownStations } = getStationsForTenant(tenant, 15);

  if (ownStations.length === 0) {
    const latPad = 0.032;
    const lngPad = 0.052;
    return [
      {
        id: tenant.id,
        name: tenant.name,
        brigadeName: `Feuerwehr ${tenant.shortName}`,
        stationAddress: tenant.address || tenant.seat,
        stationLat: tenant.centerLat,
        stationLng: tenant.centerLng,
        centerLat: tenant.centerLat,
        centerLng: tenant.centerLng,
        previewZoom: Math.max(tenant.defaultZoom, 12),
        detailZoom: 14,
        bounds: [
          [tenant.centerLat - latPad, tenant.centerLng - lngPad],
          [tenant.centerLat + latPad, tenant.centerLng + lngPad],
        ],
        districts: (tenant.municipalities.length > 0
          ? tenant.municipalities.slice(0, 5)
          : [tenant.seat]
        ).map((m) => ({
          name: m,
          lat: tenant.centerLat,
          lng: tenant.centerLng,
          zoom: 15,
        })),
        waterNotes: `Ortsnetz, Hydranten und Löschwasserentnahmestellen im Gebiet ${tenant.name}.`,
      },
    ];
  }

  const isSingleStation = ownStations.length === 1;
  const latPad = isSingleStation ? 0.032 : 0.022;
  const lngPad = isSingleStation ? 0.052 : 0.036;

  return ownStations.map((st) => {
    const cleanLocality = st.name.replace(/^(FF|BF)\s+/i, '').trim();
    const areaTitle =
      tenant.type === 'amt' && !/^(stadt|gemeinde|ostseebad|ostseeheilbad)\b/i.test(cleanLocality)
        ? cleanLocality
        : cleanLocality;

    // Extract Ortsteil chips cleanly from station name / address (e.g. "(OT Klein Kussewitz)" or "Lüssow/Karow")
    const districtNames: string[] = [];
    const addDistrict = (raw: string) => {
      const cleaned = raw.trim();
      if (!cleaned) return;
      if (!districtNames.some((d) => d.toLowerCase() === cleaned.toLowerCase())) {
        districtNames.push(cleaned);
      }
    };

    if (cleanLocality.includes('/')) {
      for (const part of cleanLocality.split('/')) {
        addDistrict(part.replace(/\([^)]*\)/g, ''));
      }
    } else {
      addDistrict(st.shortName);
    }

    const otMatch = st.address.match(/\(OT\s+([^)]+)\)/i);
    if (otMatch?.[1]) {
      addDistrict(otMatch[1]);
    }
    const parenMatch = cleanLocality.match(/\(([^)]+)\)/);
    if (parenMatch?.[1]) {
      addDistrict(parenMatch[1]);
    }

    // If a single-station city/municipality lists Ortsteile on the tenant, show them as chips too
    if (isSingleStation && tenant.municipalities.length > 0) {
      for (const m of tenant.municipalities.slice(0, 5)) {
        addDistrict(m);
      }
    }

    return {
      id: st.id,
      name: areaTitle,
      brigadeName: st.name,
      stationAddress: st.address,
      stationLat: st.lat,
      stationLng: st.lng,
      centerLat: st.lat,
      centerLng: st.lng,
      previewZoom: isSingleStation ? 13 : 12,
      detailZoom: 14,
      bounds: [
        [Number((st.lat - latPad).toFixed(5)), Number((st.lng - lngPad).toFixed(5))],
        [Number((st.lat + latPad).toFixed(5)), Number((st.lng + lngPad).toFixed(5))],
      ],
      districts: districtNames.map((dName) => ({
        name: dName,
        lat: st.lat,
        lng: st.lng,
        zoom: 16,
      })),
      waterNotes: `Ortsnetz, Hydranten & Löschwasserentnahmestellen im Ausrückebereich ${st.name} (${st.address}).`,
    };
  });
}

export function assignFeatureToTenantArea(
  lat: number,
  lng: number,
  areas: TenantHydrantAreaConfig[]
): string {
  if (areas.length === 0) return 'amt';

  const containing = areas.filter(
    (m) =>
      lat >= m.bounds[0][0] &&
      lat <= m.bounds[1][0] &&
      lng >= m.bounds[0][1] &&
      lng <= m.bounds[1][1]
  );

  const candidates = containing.length > 0 ? containing : areas;

  let bestId = candidates[0].id;
  let bestDistSq = Infinity;

  for (const m of candidates) {
    const refPoints = [
      { lat: m.centerLat, lng: m.centerLng },
      { lat: m.stationLat, lng: m.stationLng },
      ...m.districts.map((d) => ({ lat: d.lat, lng: d.lng })),
    ];
    for (const pt of refPoints) {
      const dLat = pt.lat - lat;
      const dLng = (pt.lng - lng) * 0.59;
      const dSq = dLat * dLat + dLng * dLng;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = m.id;
      }
    }
  }

  return bestId;
}

export const AMT_CENTER = {
  lat: 54.065,
  lng: 12.058,
  zoom: 12,
};

// Alle 7 amtsangehörigen Gemeinden im Amt Warnow-West mit exakten Gebietsgrenzen & Ortsteilen
export const MUNICIPALITY_MAP_CONFIGS: MunicipalityMapConfig[] = [
  {
    id: 'kritzmow',
    name: 'Gemeinde Kritzmow',
    brigadeName: 'FF Kritzmow (inkl. OT Klein Schwaß)',
    stationAddress: 'Satower Straße 57a, 18198 Kritzmow',
    stationLat: 54.0496,
    stationLng: 12.050059,
    centerLat: 54.0585,
    centerLng: 12.0495,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [54.036, 12.018],
      [54.088, 12.092],
    ],
    districts: [
      { name: 'Kritzmow', lat: 54.0518, lng: 12.052, zoom: 16 },
      { name: 'Klein Schwaß', lat: 54.0755, lng: 12.0336, zoom: 16 },
      { name: 'Groß Schwaß', lat: 54.0685, lng: 12.0545, zoom: 16 },
      { name: 'Klein Stove', lat: 54.0475, lng: 12.0835, zoom: 16 },
      { name: 'Groß Stove', lat: 54.0415, lng: 12.094, zoom: 16 },
    ],
    waterNotes: 'Ortsnetz Kritzmow & Gewerbegebiet, A20/B103-Abschnitt ohne direkte Hydranten.',
  },
  {
    id: 'elmenhorst',
    name: 'Gemeinde Elmenhorst/Lichtenhagen',
    brigadeName: 'FF Elmenhorst/Lichtenhagen',
    stationAddress: 'Gewerbehof 1, 18107 Elmenhorst/Lichtenhagen',
    stationLat: 54.154471,
    stationLng: 12.018999,
    centerLat: 54.1515,
    centerLng: 12.0175,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [54.128, 11.982],
      [54.176, 12.054],
    ],
    districts: [
      { name: 'Elmenhorst', lat: 54.1455, lng: 12.0055, zoom: 16 },
      { name: 'Lichtenhagen Dorf', lat: 54.1558, lng: 12.0255, zoom: 16 },
      { name: 'Stoltera / Küste', lat: 54.1675, lng: 12.01, zoom: 15 },
    ],
    waterNotes: 'Dichtes Wohngebietsnetz in Elmenhorst & Lichtenhagen Dorf, Küstenwald Stoltera beachten.',
  },
  {
    id: 'lambrechtshagen',
    name: 'Gemeinde Lambrechtshagen',
    brigadeName: 'FF Lambrechtshagen',
    stationAddress: 'Allershäger Straße 1a, 18069 Lambrechtshagen',
    stationLat: 54.102929,
    stationLng: 12.018351,
    centerLat: 54.1015,
    centerLng: 12.0285,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [54.084, 11.988],
      [54.126, 12.062],
    ],
    districts: [
      { name: 'Lambrechtshagen', lat: 54.103, lng: 12.0185, zoom: 16 },
      { name: 'Sievershagen', lat: 54.1045, lng: 12.0415, zoom: 16 },
      { name: 'Ostsee-Park', lat: 54.0955, lng: 12.0442, zoom: 16 },
      { name: 'Allershagen', lat: 54.0965, lng: 12.002, zoom: 16 },
      { name: 'Mönkweden / Vorweden', lat: 54.115, lng: 12.035, zoom: 16 },
    ],
    waterNotes: 'Stark ausgebautes Ringleitungsnetz rund um Ostsee-Park & Sievershagen.',
  },
  {
    id: 'papendorf',
    name: 'Gemeinde Papendorf',
    brigadeName: 'FF Papendorf',
    stationAddress: 'Erbsenkamp 5, 18059 Papendorf',
    stationLat: 54.04312,
    stationLng: 12.12293,
    centerLat: 54.0345,
    centerLng: 12.126,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [54.012, 12.094],
      [54.058, 12.162],
    ],
    districts: [
      { name: 'Papendorf', lat: 54.0425, lng: 12.123, zoom: 16 },
      { name: 'Sildemow', lat: 54.0275, lng: 12.1225, zoom: 16 },
      { name: 'Niendorf', lat: 54.0205, lng: 12.1045, zoom: 16 },
      { name: 'Gragetopshof', lat: 54.041, lng: 12.143, zoom: 16 },
    ],
    waterNotes: 'Ortsnetz Papendorf/Sildemow sowie offene Löschwasserentnahme an der Warnow.',
  },
  {
    id: 'poelchow',
    name: 'Gemeinde Pölchow',
    brigadeName: 'FF Pölchow',
    stationAddress: 'Huckstorfer Straße 14, 18059 Pölchow (OT Wahrstorf)',
    stationLat: 54.003664,
    stationLng: 12.095133,
    centerLat: 54.0045,
    centerLng: 12.1045,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [53.984, 12.076],
      [54.022, 12.144],
    ],
    districts: [
      { name: 'Pölchow', lat: 54.0005, lng: 12.117, zoom: 16 },
      { name: 'Wahrstorf', lat: 54.004, lng: 12.0955, zoom: 16 },
      { name: 'Huckstorf', lat: 54.0115, lng: 12.085, zoom: 16 },
    ],
    waterNotes: 'Ortslagen Pölchow, Wahrstorf, Huckstorf sowie Saugstellen Richtung Warnow.',
  },
  {
    id: 'staebelow',
    name: 'Gemeinde Stäbelow',
    brigadeName: 'FF Stäbelow',
    stationAddress: 'Schulweg 4, 18198 Stäbelow',
    stationLat: 54.039424,
    stationLng: 12.023699,
    centerLat: 54.0395,
    centerLng: 12.0125,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [54.019, 11.98],
      [54.06, 12.044],
    ],
    districts: [
      { name: 'Stäbelow', lat: 54.0394, lng: 12.0237, zoom: 16 },
      { name: 'Bliesekow', lat: 54.029, lng: 11.999, zoom: 16 },
      { name: 'Wilsen', lat: 54.0525, lng: 11.996, zoom: 16 },
    ],
    waterNotes: 'Hydranten in Stäbelow, Bliesekow & Wilsen; bei Flächenbränden Löschteiche & Pendelverkehr nutzen.',
  },
  {
    id: 'ziesendorf',
    name: 'Gemeinde Ziesendorf',
    brigadeName: 'FF Ziesendorf',
    stationAddress: 'Dorfplatz 5b, 18059 Ziesendorf',
    stationLat: 53.994574,
    stationLng: 12.040505,
    centerLat: 53.9965,
    centerLng: 12.0445,
    previewZoom: 12,
    detailZoom: 14,
    bounds: [
      [53.974, 12.005],
      [54.022, 12.082],
    ],
    districts: [
      { name: 'Ziesendorf', lat: 53.9946, lng: 12.0405, zoom: 16 },
      { name: 'Buchholz', lat: 54.011, lng: 12.045, zoom: 16 },
      { name: 'Fahrenholz', lat: 53.999, lng: 12.0645, zoom: 16 },
      { name: 'Nienhusen', lat: 53.9875, lng: 12.062, zoom: 16 },
      { name: 'Schlage', lat: 53.9845, lng: 12.0255, zoom: 16 },
    ],
    waterNotes: 'Weitläufige Ortsteile mit Löschwasserteichen, Zisternen und Ortsnetzhydranten.',
  },
];

export const HYDRANT_CATEGORY_META: Record<
  HydrantCategory,
  {
    label: string;
    shortLabel: string;
    symbol: string;
    colorHex: string;
    badgeClass: string;
    description: string;
  }
> = {
  underground: {
    label: 'Unterflurhydrant',
    shortLabel: 'Unterflur (U)',
    symbol: 'U',
    colorHex: '#dc2626',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40',
    description: 'Unterirdischer Hydrant (Straßenkappe, Standrohr erforderlich)',
  },
  pillar: {
    label: 'Überflurhydrant',
    shortLabel: 'Überflur (O)',
    symbol: 'O',
    colorHex: '#ef4444',
    badgeClass: 'bg-red-500/20 text-red-200 border-red-400/50',
    description: 'Oberirdischer Säulenhydrant mit direktem B-/A-Abgang',
  },
  wall: {
    label: 'Wandhydrant',
    shortLabel: 'Wand (W)',
    symbol: 'W',
    colorHex: '#f97316',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    description: 'Gebäude- oder Wandhydrant',
  },
  dry: {
    label: 'Trockenhydrant / Steigleitung',
    shortLabel: 'Trocken (Ø)',
    symbol: 'Ø',
    colorHex: '#e11d48',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    description: 'Trockene Löschwasserleitung / Einspeisepunkt',
  },
  hydrant_other: {
    label: 'Hydrant (allgemein)',
    shortLabel: 'Hydrant (H)',
    symbol: 'H',
    colorHex: '#dc2626',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40',
    description: 'Hydrant ohne nähere Bauartangabe in OpenStreetMap',
  },
  water_tank: {
    label: 'Löschwasserbehälter / Zisterne',
    shortLabel: 'Zisterne (Z)',
    symbol: 'Z',
    colorHex: '#0284c7',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    description: 'Unter- oder oberirdischer Löschwasservorrat / Zisterne',
  },
  suction_pond: {
    label: 'Saugstelle / Löschwasserteich',
    shortLabel: 'Saugstelle (S)',
    symbol: 'S',
    colorHex: '#2563eb',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
    description: 'Offene Löschwasserentnahme (Teich, Bach, Warnow, Brunnen)',
  },
  defibrillator: {
    label: 'Defibrillator (AED)',
    shortLabel: 'AED',
    symbol: 'AED',
    colorHex: '#16a34a',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    description: 'Automatisierter Externer Defibrillator (öffentlich / Feuerwehr)',
  },
};

export function getOpenFireMapUrl(lat: number, lng: number, zoom = 16): string {
  return `https://www.openfiremap.org/?zoom=${zoom}&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`;
}

export function assignMunicipalityId(lat: number, lng: number): LocalBrigadeId {
  // First check if coordinate falls squarely inside a single municipality's bounds
  const containing = MUNICIPALITY_MAP_CONFIGS.filter(
    (m) =>
      lat >= m.bounds[0][0] &&
      lat <= m.bounds[1][0] &&
      lng >= m.bounds[0][1] &&
      lng <= m.bounds[1][1]
  );

  const candidates = containing.length > 0 ? containing : MUNICIPALITY_MAP_CONFIGS;

  // Pick nearest district/center among candidates for exact boundary disambiguation
  let bestId: LocalBrigadeId = candidates[0].id;
  let bestDistSq = Infinity;

  for (const m of candidates) {
    const refPoints = [
      { lat: m.centerLat, lng: m.centerLng },
      { lat: m.stationLat, lng: m.stationLng },
      ...m.districts.map((d) => ({ lat: d.lat, lng: d.lng })),
    ];
    for (const pt of refPoints) {
      const dLat = pt.lat - lat;
      const dLng = (pt.lng - lng) * 0.59; // cos(54°) longitude scaling
      const dSq = dLat * dLat + dLng * dLng;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = m.id;
      }
    }
  }

  return bestId;
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const POSITION_TRANSLATIONS: Record<string, string> = {
  lane: 'Fahrbahn',
  parking_lot: 'Parkplatz',
  sidewalk: 'Gehweg',
  green: 'Grünfläche / Bankett',
  underground: 'Unterirdisch',
};

function formatDiameter(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) return `DN ${trimmed}`;
  return trimmed;
}

function formatVolume(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return `${trimmed} m³`;
  return trimmed;
}

function classifyOsmElement(
  el: OverpassElement,
  tenantId: string = DEFAULT_TENANT_ID
): HydrantFeature | null {
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  const tags = el.tags || {};

  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const emergency = tags.emergency || '';
  const hydrantType = (tags['fire_hydrant:type'] || '').toLowerCase();

  let category: HydrantCategory | null = null;

  if (emergency === 'fire_hydrant') {
    if (hydrantType === 'underground') {
      category = 'underground';
    } else if (hydrantType === 'pillar') {
      category = 'pillar';
    } else if (hydrantType === 'wall') {
      category = 'wall';
    } else if (
      hydrantType === 'dry_hydrant' ||
      hydrantType === 'dry_riser_inlet' ||
      tags['fire_hydrant:pressure'] === '0'
    ) {
      category = 'dry';
    } else if (hydrantType === 'pond') {
      category = 'suction_pond';
    } else if (hydrantType === 'pipe') {
      category = 'water_tank';
    } else {
      category = 'hydrant_other';
    }
  } else if (emergency === 'water_tank') {
    category = 'water_tank';
  } else if (emergency === 'suction_point' || emergency === 'fire_water_pond') {
    category = 'suction_pond';
  } else if (emergency === 'defibrillator') {
    category = 'defibrillator';
  }

  if (!category) return null;

  const meta = HYDRANT_CATEGORY_META[category];
  const rawPos = tags['fire_hydrant:position'] || tags['defibrillator:location'] || '';
  const position = POSITION_TRANSLATIONS[rawPos.toLowerCase()] || rawPos || undefined;

  return {
    id: `${el.type}_${el.id}`,
    osmType: el.type,
    osmId: el.id,
    lat,
    lng,
    category,
    municipalityId:
      tenantId === DEFAULT_TENANT_ID ? assignMunicipalityId(lat, lng) : tenantId,
    symbolCode: meta.symbol,
    title: tags.name || meta.label,
    diameter: formatDiameter(tags['fire_hydrant:diameter'] || tags.diameter),
    flowRate: tags['fire_hydrant:flow_rate'] || tags.flow_rate || undefined,
    pressure: tags['fire_hydrant:pressure'] || undefined,
    volume: formatVolume(tags['water_tank:volume'] || tags.capacity || tags.volume),
    position,
    ref: tags.ref || tags['fire_hydrant:ref'] || undefined,
    description: tags.description || tags.note || undefined,
    operator: tags.operator || undefined,
    rawTags: tags,
  };
}

const CACHE_STORAGE_KEY_PREFIX = 'openfiremap_hydrants_v3_';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 Minuten

interface CachedHydrantPayload {
  fetchedAt: number;
  features: HydrantFeature[];
}

function getCacheKeyForTenant(tenantId: string): string {
  return `${CACHE_STORAGE_KEY_PREFIX}${tenantId || DEFAULT_TENANT_ID}`;
}

export function getCachedTenantHydrants(tenantId: string): CachedHydrantPayload | null {
  try {
    const raw = window.localStorage.getItem(getCacheKeyForTenant(tenantId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedHydrantPayload;
    if (!parsed || !Array.isArray(parsed.features)) return null;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getCachedHydrants(): CachedHydrantPayload | null {
  return getCachedTenantHydrants(DEFAULT_TENANT_ID);
}

function saveCachedTenantHydrants(
  tenantId: string,
  features: HydrantFeature[]
): CachedHydrantPayload {
  const payload: CachedHydrantPayload = {
    fetchedAt: Date.now(),
    features,
  };
  try {
    window.localStorage.setItem(getCacheKeyForTenant(tenantId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
  return payload;
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

export async function fetchTenantHydrants(
  tenant: TenantConfig,
  forceRefresh = false
): Promise<{ features: HydrantFeature[]; fetchedAt: number; fromCache: boolean }> {
  const tenantId = tenant.id || DEFAULT_TENANT_ID;
  if (!forceRefresh) {
    const cached = getCachedTenantHydrants(tenantId);
    if (cached && cached.features.length > 0) {
      return { features: cached.features, fetchedAt: cached.fetchedAt, fromCache: true };
    }
  }

  const bounds = getTenantHydrantBbox(tenant);
  const bbox = `${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;
  const query = `[out:json][timeout:25];
(
  node["emergency"="fire_hydrant"](${bbox});
  node["emergency"="water_tank"](${bbox});
  way["emergency"="water_tank"](${bbox});
  node["emergency"="suction_point"](${bbox});
  node["emergency"="fire_water_pond"](${bbox});
  way["emergency"="fire_water_pond"](${bbox});
  node["emergency"="defibrillator"](${bbox});
);
out center tags;`;

  let lastError: Error | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });

      window.clearTimeout(timer);

      if (!response.ok) {
        throw new Error(`Overpass HTTP ${response.status}`);
      }

      const data = (await response.json()) as OverpassResponse;
      const seen = new Set<string>();
      const features: HydrantFeature[] = [];

      for (const el of data.elements || []) {
        const parsed = classifyOsmElement(el, tenantId);
        if (parsed && !seen.has(parsed.id)) {
          seen.add(parsed.id);
          features.push(parsed);
        }
      }

      const saved = saveCachedTenantHydrants(tenantId, features);
      return { features: saved.features, fetchedAt: saved.fetchedAt, fromCache: false };
    } catch (err) {
      window.clearTimeout(timer);
      lastError = err instanceof Error ? err : new Error('Abfrage fehlgeschlagen');
    }
  }

  // Fallback to stale cache if live network failed
  try {
    const raw = window.localStorage.getItem(getCacheKeyForTenant(tenantId));
    if (raw) {
      const stale = JSON.parse(raw) as CachedHydrantPayload;
      if (stale?.features?.length) {
        return { features: stale.features, fetchedAt: stale.fetchedAt, fromCache: true };
      }
    }
  } catch {
    // Ignore
  }

  throw lastError || new Error('OpenStreetMap / OpenFireMap-Daten konnten derzeit nicht geladen werden.');
}

export async function fetchAmtWarnowWestHydrants(
  forceRefresh = false
): Promise<{ features: HydrantFeature[]; fetchedAt: number; fromCache: boolean }> {
  return fetchTenantHydrants(getDefaultTenant(), forceRefresh);
}
