import React from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Wind,
} from 'lucide-react';
import {
  TrafficAlertItem,
  TrafficSeverity,
  WeatherVisualKind,
  useRegionalFeed,
} from '../lib/regionalFeedService';
import { Announcement, TenantConfig } from '../types';

interface RegionalStatusPanelProps {
  variant?: 'login' | 'dashboard';
  activeTenant?: TenantConfig;
  localTrafficNotices?: Announcement[];
  onFocusCoordinates?: (lat: number, lng: number, zoom?: number) => void;
}

function WeatherGlyph({ kind, className }: { kind: WeatherVisualKind; className?: string }) {
  switch (kind) {
    case 'clear':
      return <Sun className={className} />;
    case 'partly':
      return <CloudSun className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'snow':
      return <CloudSnow className={className} />;
    case 'storm':
      return <CloudLightning className={className} />;
    default:
      return <Cloud className={className} />;
  }
}

const SEVERITY_META: Record<TrafficSeverity, { label: string; textClass: string }> = {
  sperrung: { label: 'Sperrung', textClass: 'text-red-400 font-bold' },
  warnung: { label: 'Warnung / Stau', textClass: 'text-amber-400 font-semibold' },
  baustelle: { label: 'Baustelle', textClass: 'text-sky-400 font-semibold' },
};

export const RegionalStatusPanel: React.FC<RegionalStatusPanelProps> = ({
  variant = 'dashboard',
  activeTenant,
  localTrafficNotices = [],
  onFocusCoordinates,
}) => {
  const { data, loading, refreshing, refreshNow, lastUpdatedLabel, nextRefreshLabel } =
    useRegionalFeed(activeTenant);

  const tenantName = activeTenant?.name || 'Amt Warnow-West';
  const tenantSeat = activeTenant?.seat || 'Kritzmow';
  const centerLat = activeTenant?.centerLat ?? 54.0535;
  const centerLng = activeTenant?.centerLng ?? 12.0615;

  const weather = data?.weather ?? null;
  const traffic = data?.traffic ?? [];
  const isCompact = variant === 'login';

  const maxTrafficItems = isCompact ? 3 : 5;
  const visibleTraffic = traffic.slice(0, maxTrafficItems);
  const immediateCount = traffic.filter((t) => t.inImmediateCorridor).length;

  return (
    <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
      {/* Shared Header with Hourly Update Metadata & Manual Refresh */}
      <div className="px-5 py-3.5 border-b border-slate-800/90 bg-[#080e1d] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-white">
            Wetter {tenantSeat} &amp; Verkehrslage {tenantName}
          </h2>
          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular">
            <span>
              Standort {tenantSeat} ({centerLat.toFixed(2)}°N, {centerLng.toFixed(2)}°O)
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {lastUpdatedLabel
                ? `Stand ${lastUpdatedLabel} Uhr (stündl. Update ${nextRefreshLabel} Uhr)`
                : 'Stündliche Aktualisierung aktiv'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refreshNow()}
          disabled={refreshing || loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0b1224] border border-slate-700/80 hover:bg-[#121d38] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-sky-400 ${refreshing || loading ? 'animate-spin' : ''}`}
          />
          Aktualisieren
        </button>
      </div>

      {/* Two-Column Split: Weather (Left) + Traffic (Right) */}
      <div
        className={`grid grid-cols-1 ${
          isCompact ? 'xl:grid-cols-12' : 'lg:grid-cols-12'
        } divide-y ${isCompact ? 'xl:divide-y-0 xl:divide-x' : 'lg:divide-y-0 lg:divide-x'} divide-slate-800/90`}
      >
        {/* Left: Active Amt Central Weather */}
        <div className={`${isCompact ? 'xl:col-span-5' : 'lg:col-span-5'} p-5 space-y-4`}>
          <div className="text-xs font-semibold text-sky-400">
            Wetter {tenantSeat} · Einsatzdaten {tenantName}
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-12 bg-slate-800/60 rounded animate-pulse" />
              <div className="h-16 bg-slate-800/50 rounded animate-pulse" />
            </div>
          ) : weather ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <WeatherGlyph
                    kind={weather.visualKind}
                    className="w-10 h-10 text-sky-400 shrink-0"
                  />
                  <div>
                    <div className="text-3xl font-bold tracking-tight text-white font-mono-tabular">
                      {weather.temperatureC.toFixed(1).replace('.', ',')} °C
                    </div>
                    <div className="text-xs text-slate-300 font-medium">
                      {weather.conditionLabel}
                    </div>
                  </div>
                </div>

                <div className="text-right text-xs text-slate-400 font-mono-tabular space-y-0.5">
                  <div>Gefühlt {weather.apparentTemperatureC.toFixed(1).replace('.', ',')} °C</div>
                  {weather.tempMinC !== null && weather.tempMaxC !== null && (
                    <div>
                      Tagesbereich {Math.round(weather.tempMinC)}° / {Math.round(weather.tempMaxC)}°
                    </div>
                  )}
                </div>
              </div>

              {/* Fire-Operations Relevant Weather Metrics */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3 border-t border-slate-800/80 text-xs">
                <div className="flex items-start gap-2">
                  <Wind className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-slate-400">Wind / Böen</div>
                    <div className="font-mono-tabular font-semibold text-white">
                      {weather.windSpeedKmh} km/h · Böen {weather.windGustsKmh} km/h
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Compass className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-slate-400">Wind- / Rauchrichtung</div>
                    <div className="font-mono-tabular font-semibold text-white">
                      aus {weather.windCompass} ({weather.windDirectionDeg}°) → Zug{' '}
                      {weather.smokeDriftCompass}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Droplets className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-slate-400">Niederschlag / Feuchte</div>
                    <div className="font-mono-tabular font-semibold text-slate-200">
                      {weather.precipitationMm.toFixed(1).replace('.', ',')} mm ·{' '}
                      {weather.humidityPct} % r.F.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <CloudRain className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-slate-400">Regenrisiko / Luftdruck</div>
                    <div className="font-mono-tabular font-semibold text-slate-200">
                      {weather.rainProbMaxPct !== null ? `${weather.rainProbMaxPct} %` : '—'} ·{' '}
                      {weather.pressureHpa} hPa
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              {data?.weatherError || `Wetterdaten für ${tenantSeat} werden geladen...`}
            </div>
          )}
        </div>

        {/* Right: Traffic Alerts for Active Amt */}
        <div className={`${isCompact ? 'xl:col-span-7' : 'lg:col-span-7'} p-5 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-sky-400">
              Verkehrsmeldungen {tenantName} (BAB A20 · A19 · Umland)
            </div>
            <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
              {immediateCount + localTrafficNotices.length > 0
                ? `${immediateCount + localTrafficNotices.length} im Nahbereich`
                : 'Nahbereich frei'}
            </span>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              <div className="h-11 bg-slate-800/60 rounded animate-pulse" />
              <div className="h-11 bg-slate-800/50 rounded animate-pulse" />
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Local Amt/Brigade Traffic Notices (B103, L10, L12 etc. from Firestore) */}
              {localTrafficNotices.slice(0, 2).map((notice) => (
                <div
                  key={`local_${notice.id}`}
                  className="py-2 border-b border-slate-800/80 last:border-b-0 space-y-0.5"
                >
                  <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2">
                    <span className="text-amber-400 font-semibold">Amtshinweis Verkehr</span>
                    <span aria-hidden="true">·</span>
                    <span>Orts- &amp; Landesstraßen</span>
                  </div>
                  <div className="text-xs font-semibold text-white leading-snug">
                    {notice.title}
                  </div>
                  {!isCompact && (
                    <p className="text-[11px] text-slate-400 line-clamp-2">{notice.body}</p>
                  )}
                </div>
              ))}

              {/* Live Autobahn GmbH Traffic Feed (A20 / A19 Corridor) */}
              {visibleTraffic.length === 0 && localTrafficNotices.length === 0 ? (
                <div className="py-4 text-xs text-slate-300 space-y-1">
                  <div className="font-semibold text-emerald-400">
                    Keine akuten Sperrungen oder Staumeldungen im Bereich {tenantName}
                  </div>
                  <p className="text-slate-400">
                    Die umliegenden Fernverkehrsachsen (BAB A20 / A19) melden derzeit keine
                    Störungen.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {visibleTraffic.map((item: TrafficAlertItem) => {
                    const sev = SEVERITY_META[item.severity];
                    return (
                      <div
                        key={item.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className={sev.textClass}>{sev.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular text-slate-300">{item.road}</span>
                            {item.distanceKm !== null && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  {item.inImmediateCorridor
                                    ? `ca. ${item.distanceKm} km ab ${tenantSeat}`
                                    : `Überregional · ${item.distanceKm} km`}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-white leading-snug">
                            {item.title}
                            {item.subtitle ? ` (${item.subtitle})` : ''}
                          </div>
                          {item.details && (
                            <p className="text-[11px] text-slate-400 line-clamp-2">
                              {item.details}
                            </p>
                          )}
                        </div>

                        {onFocusCoordinates && item.lat !== null && item.lng !== null && (
                          <button
                            type="button"
                            onClick={() => onFocusCoordinates(item.lat!, item.lng!, 13)}
                            title="Auf Lagekarte anzeigen"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-400 hover:text-sky-300 bg-[#080e1d] border border-slate-700/80 rounded-md whitespace-nowrap shrink-0 mt-0.5"
                          >
                            <MapPin className="w-3 h-3" />
                            Karte
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {data?.trafficError && (
                <div className="text-[11px] text-amber-400 flex items-center gap-1.5 pt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{data.trafficError}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
