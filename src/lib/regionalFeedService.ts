import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TENANT_ID } from '../data/tenants';
import { TenantConfig } from '../types';

export const KRITZMOW_COORDS = {
  lat: 54.0535,
  lng: 12.0615,
  label: 'Gemeinde Kritzmow (Zentralstation Amt Warnow-West)',
} as const;

export const HOURLY_REFRESH_MS = 60 * 60 * 1000; // 1 Stunde
const CACHE_STORAGE_KEY_PREFIX = 'ef_regional_feed_v2_';

export type WeatherVisualKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface KritzmowWeatherData {
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  weatherCode: number;
  conditionLabel: string;
  visualKind: WeatherVisualKind;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  windCompass: string;
  smokeDriftCompass: string;
  pressureHpa: number;
  tempMinC: number | null;
  tempMaxC: number | null;
  rainProbMaxPct: number | null;
  gustsMaxKmh: number | null;
  measuredAtIso: string;
}

export type TrafficSeverity = 'sperrung' | 'warnung' | 'baustelle';

export interface TrafficAlertItem {
  id: string;
  road: string;
  title: string;
  subtitle: string;
  details: string;
  severity: TrafficSeverity;
  isBlocked: boolean;
  distanceKm: number | null;
  inImmediateCorridor: boolean;
  lat: number | null;
  lng: number | null;
  startedAt: string;
  source: string;
}

export interface RegionalFeedPayload {
  weather: KritzmowWeatherData | null;
  weatherError: string | null;
  traffic: TrafficAlertItem[];
  trafficError: string | null;
  fetchedAt: number;
}

const COMPASS_POINTS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'] as const;

function degreesToCompass(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return COMPASS_POINTS[idx];
}

function interpretWmoCode(code: number): { label: string; visualKind: WeatherVisualKind } {
  if (code === 0) return { label: 'Klar / Sonnig', visualKind: 'clear' };
  if (code === 1) return { label: 'Überwiegend klar', visualKind: 'partly' };
  if (code === 2) return { label: 'Teilweise bewölkt', visualKind: 'partly' };
  if (code === 3) return { label: 'Bedeckt', visualKind: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Nebel / Reifnebel', visualKind: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Nieselregen', visualKind: 'rain' };
  if (code >= 61 && code <= 67) return { label: 'Regen', visualKind: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Schneefall', visualKind: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Regenschauer', visualKind: 'rain' };
  if (code === 85 || code === 86) return { label: 'Schneeschauer', visualKind: 'snow' };
  if (code >= 95) return { label: 'Gewitter / Starkböen', visualKind: 'storm' };
  return { label: 'Wechselhaft', visualKind: 'cloudy' };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const CORRIDOR_KEYWORDS = [
  'rostock',
  'kritzmow',
  'papendorf',
  'lambrechtshagen',
  'bad doberan',
  'kröpelin',
  'dummerstorf',
  'kavelstorf',
  'stäbelow',
  'ziesendorf',
  'elmenhorst',
  'lichtenhagen',
  'pölchow',
  'warnow',
  'b103',
  'sanitz',
  'tessin',
  'laage',
];

async function fetchTenantWeather(
  lat: number,
  lng: number,
  seatName: string
): Promise<KritzmowWeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max` +
    `&forecast_days=1&timezone=Europe%2FBerlin`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Wetterdienst nicht erreichbar (HTTP ${res.status})`);
  }
  const json = (await res.json()) as {
    current?: {
      time?: string;
      temperature_2m?: number;
      apparent_temperature?: number;
      relative_humidity_2m?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      wind_direction_10m?: number;
      wind_gusts_10m?: number;
      surface_pressure?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
      wind_gusts_10m_max?: number[];
    };
  };

  if (!json.current) {
    throw new Error(`Wetterdaten für ${seatName} unvollständig.`);
  }

  const c = json.current;
  const wmo = Number(c.weather_code ?? 3);
  const { label, visualKind } = interpretWmoCode(wmo);
  const windDir = Number(c.wind_direction_10m ?? 0);

  return {
    temperatureC: Number(c.temperature_2m ?? 0),
    apparentTemperatureC: Number(c.apparent_temperature ?? c.temperature_2m ?? 0),
    humidityPct: Math.round(Number(c.relative_humidity_2m ?? 0)),
    precipitationMm: Number(c.precipitation ?? 0),
    weatherCode: wmo,
    conditionLabel: label,
    visualKind,
    windSpeedKmh: Math.round(Number(c.wind_speed_10m ?? 0)),
    windGustsKmh: Math.round(Number(c.wind_gusts_10m ?? 0)),
    windDirectionDeg: Math.round(windDir),
    windCompass: degreesToCompass(windDir),
    smokeDriftCompass: degreesToCompass((windDir + 180) % 360),
    pressureHpa: Math.round(Number(c.surface_pressure ?? 1013)),
    tempMinC: json.daily?.temperature_2m_min?.[0] ?? null,
    tempMaxC: json.daily?.temperature_2m_max?.[0] ?? null,
    rainProbMaxPct: json.daily?.precipitation_probability_max?.[0] ?? null,
    gustsMaxKmh:
      json.daily?.wind_gusts_10m_max?.[0] !== undefined
        ? Math.round(json.daily.wind_gusts_10m_max[0])
        : null,
    measuredAtIso: c.time || new Date().toISOString(),
  };
}

interface RawAutobahnItem {
  identifier?: string;
  title?: string;
  subtitle?: string;
  description?: string[];
  isBlocked?: string | boolean;
  future?: boolean;
  startTimestamp?: string;
  coordinate?: { lat?: string | number; long?: string | number };
}

async function fetchAutobahnEndpoint(
  road: 'A20' | 'A19',
  service: 'warning' | 'closure' | 'roadworks',
  severity: TrafficSeverity,
  refLat: number,
  refLng: number,
  keywords: string[]
): Promise<TrafficAlertItem[]> {
  const url = `https://verkehr.autobahn.de/o/autobahn/${road}/services/${service}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as Record<string, RawAutobahnItem[] | undefined>;
  const list = json[service] || [];

  const parsed: TrafficAlertItem[] = [];
  for (const item of list) {
    if (item.future) continue;
    const lat = item.coordinate?.lat !== undefined ? Number(item.coordinate.lat) : null;
    const lng = item.coordinate?.long !== undefined ? Number(item.coordinate.long) : null;
    const validCoords =
      lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);
    const distanceKm = validCoords
      ? Math.round(haversineKm(refLat, refLng, lat, lng))
      : null;

    const title = (item.title || `${road} Verkehrsmeldung`).trim();
    const subtitle = (item.subtitle || '').trim();
    const descLines = (item.description || [])
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('Beginn:') && !line.startsWith('Ende:'));
    const details = descLines.slice(0, 2).join(' · ');

    const combinedText = `${title} ${subtitle} ${details}`.toLowerCase();
    const matchesKeyword = keywords.some((kw) => combinedText.includes(kw));
    const inImmediateCorridor =
      (distanceKm !== null && distanceKm <= 45) || matchesKeyword;

    // Keep only events relevant to the region (<= 95 km or keyword match)
    if (!inImmediateCorridor && (distanceKm === null || distanceKm > 95)) {
      continue;
    }

    parsed.push({
      id: item.identifier || `${road}_${service}_${title}`,
      road,
      title,
      subtitle,
      details,
      severity: item.isBlocked === 'true' || item.isBlocked === true ? 'sperrung' : severity,
      isBlocked: item.isBlocked === 'true' || item.isBlocked === true,
      distanceKm,
      inImmediateCorridor,
      lat: validCoords ? lat : null,
      lng: validCoords ? lng : null,
      startedAt: item.startTimestamp || '',
      source: 'Autobahn GmbH (Live)',
    });
  }
  return parsed;
}

async function fetchTenantTraffic(
  refLat: number,
  refLng: number,
  keywords: string[]
): Promise<TrafficAlertItem[]> {
  const results = await Promise.allSettled([
    fetchAutobahnEndpoint('A20', 'warning', 'warnung', refLat, refLng, keywords),
    fetchAutobahnEndpoint('A20', 'closure', 'sperrung', refLat, refLng, keywords),
    fetchAutobahnEndpoint('A20', 'roadworks', 'baustelle', refLat, refLng, keywords),
    fetchAutobahnEndpoint('A19', 'warning', 'warnung', refLat, refLng, keywords),
    fetchAutobahnEndpoint('A19', 'closure', 'sperrung', refLat, refLng, keywords),
    fetchAutobahnEndpoint('A19', 'roadworks', 'baustelle', refLat, refLng, keywords),
  ]);

  const seen = new Set<string>();
  const combined: TrafficAlertItem[] = [];
  let succeededCount = 0;

  for (const r of results) {
    if (r.status === 'fulfilled') {
      succeededCount += 1;
      for (const item of r.value) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
  }

  if (succeededCount === 0) {
    throw new Error('Verkehrsdienst (Autobahn GmbH) derzeit nicht erreichbar.');
  }

  const severityOrder: Record<TrafficSeverity, number> = {
    sperrung: 0,
    warnung: 1,
    baustelle: 2,
  };

  return combined
    .sort((a, b) => {
      if (a.inImmediateCorridor !== b.inImmediateCorridor) {
        return a.inImmediateCorridor ? -1 : 1;
      }
      if (severityOrder[a.severity] !== severityOrder[b.severity]) {
        return severityOrder[a.severity] - severityOrder[b.severity];
      }
      return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
    })
    .slice(0, 6);
}

const memoryCacheMap: Record<string, RegionalFeedPayload> = {};

function getCacheKey(tenantId: string): string {
  return `${CACHE_STORAGE_KEY_PREFIX}${tenantId || DEFAULT_TENANT_ID}`;
}

function readCachedFeed(tenantId: string): RegionalFeedPayload | null {
  const key = getCacheKey(tenantId);
  const mem = memoryCacheMap[key];
  if (mem && Date.now() - mem.fetchedAt < HOURLY_REFRESH_MS) {
    return mem;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RegionalFeedPayload;
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      Date.now() - parsed.fetchedAt < HOURLY_REFRESH_MS
    ) {
      memoryCacheMap[key] = parsed;
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeCachedFeed(tenantId: string, payload: RegionalFeedPayload): void {
  const key = getCacheKey(tenantId);
  memoryCacheMap[key] = payload;
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore quota/storage errors
  }
}

export async function fetchRegionalFeed(
  forceRefresh = false,
  tenant?: TenantConfig
): Promise<RegionalFeedPayload> {
  const tenantId = tenant?.id || DEFAULT_TENANT_ID;
  const refLat = tenant?.centerLat ?? KRITZMOW_COORDS.lat;
  const refLng = tenant?.centerLng ?? KRITZMOW_COORDS.lng;
  const seatName = tenant?.seat || 'Kritzmow';
  const keywords =
    tenant && tenant.id !== DEFAULT_TENANT_ID
      ? [
          tenant.seat.toLowerCase(),
          tenant.shortName.toLowerCase(),
          ...tenant.municipalities.map((m) => m.toLowerCase()),
        ].filter(Boolean)
      : CORRIDOR_KEYWORDS;

  if (!forceRefresh) {
    const cached = readCachedFeed(tenantId);
    if (cached) return cached;
  }

  const [weatherRes, trafficRes] = await Promise.allSettled([
    fetchTenantWeather(refLat, refLng, seatName),
    fetchTenantTraffic(refLat, refLng, keywords),
  ]);

  const payload: RegionalFeedPayload = {
    weather: weatherRes.status === 'fulfilled' ? weatherRes.value : null,
    weatherError:
      weatherRes.status === 'rejected'
        ? weatherRes.reason instanceof Error
          ? weatherRes.reason.message
          : 'Wetterdaten konnten nicht geladen werden.'
        : null,
    traffic: trafficRes.status === 'fulfilled' ? trafficRes.value : [],
    trafficError:
      trafficRes.status === 'rejected'
        ? trafficRes.reason instanceof Error
          ? trafficRes.reason.message
          : 'Verkehrsmeldungen konnten nicht geladen werden.'
        : null,
    fetchedAt: Date.now(),
  };

  if (payload.weather || !payload.trafficError) {
    writeCachedFeed(tenantId, payload);
  }
  return payload;
}

export function useRegionalFeed(tenant?: TenantConfig) {
  const tenantId = tenant?.id || DEFAULT_TENANT_ID;
  const [data, setData] = useState<RegionalFeedPayload | null>(() => readCachedFeed(tenantId));
  const [loading, setLoading] = useState<boolean>(() => !readCachedFeed(tenantId));
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (force = false) => {
      if (force) setRefreshing(true);
      else if (!readCachedFeed(tenantId)) setLoading(true);
      try {
        const next = await fetchRegionalFeed(force, tenant);
        setData(next);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tenantId, tenant]
  );

  useEffect(() => {
    const cached = readCachedFeed(tenantId);
    setData(cached);
    setLoading(!cached);
    void load(false);
    const interval = window.setInterval(() => {
      void load(true);
    }, HOURLY_REFRESH_MS);
    return () => window.clearInterval(interval);
  }, [load, tenantId]);

  const lastUpdatedLabel = data?.fetchedAt
    ? new Intl.DateTimeFormat('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(data.fetchedAt))
    : null;

  const nextRefreshLabel = data?.fetchedAt
    ? new Intl.DateTimeFormat('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(data.fetchedAt + HOURLY_REFRESH_MS))
    : null;

  return {
    data,
    loading,
    refreshing,
    refreshNow: () => load(true),
    lastUpdatedLabel,
    nextRefreshLabel,
  };
}
