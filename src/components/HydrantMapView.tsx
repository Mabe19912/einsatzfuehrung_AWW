import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Check,
  Compass,
  Copy,
  Droplets,
  ExternalLink,
  Flame,
  Layers,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Target,
  Waves,
} from 'lucide-react';
import {
  HYDRANT_CATEGORY_META,
  MUNICIPALITY_MAP_CONFIGS,
  fetchTenantHydrants,
  getCachedTenantHydrants,
  getOpenFireMapUrl,
} from '../data/hydrantService';
import { DEFAULT_TENANT_ID } from '../data/tenants';
import { getStationsForTenant } from '../data/fireStationsCatalog';
import {
  HydrantCategory,
  HydrantFeature,
  LocalBrigadeId,
  MunicipalityMapConfig,
  TenantConfig,
} from '../types';

type BaseLayerId = 'osm' | 'satellite' | 'topo';
type SelectedArea = LocalBrigadeId | 'amt' | null;

const BASE_TILE_LAYERS: Record<
  BaseLayerId,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap-Mitwirkende · Orientiert an OpenFireMap',
    maxZoom: 19,
  },
  satellite: {
    label: 'Luftbild / Satellit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery · Hydrantendaten: OpenStreetMap',
    maxZoom: 19,
  },
  topo: {
    label: 'Topografie',
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap (CC-BY-SA) · Hydrantendaten: OpenStreetMap',
    maxZoom: 17,
  },
};

function isHydrantCategory(cat: HydrantCategory): boolean {
  return (
    cat === 'underground' ||
    cat === 'pillar' ||
    cat === 'wall' ||
    cat === 'dry' ||
    cat === 'hydrant_other'
  );
}

function isWaterSourceCategory(cat: HydrantCategory): boolean {
  return cat === 'water_tank' || cat === 'suction_pond';
}

function buildOpenFireMapIcon(feature: HydrantFeature, selected: boolean): L.DivIcon {
  const size = selected ? 34 : 26;
  const meta = HYDRANT_CATEGORY_META[feature.category];
  const strokeColor = selected ? '#facc15' : '#ffffff';
  const strokeWidth = selected ? 2.6 : 1.8;

  let svgContent = '';
  if (feature.category === 'underground') {
    // OpenFireMap U: red circle with bold white U
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
        <circle cx="14" cy="14" r="11.5" fill="#dc2626" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
        <text x="14" y="18.5" text-anchor="middle" fill="#ffffff" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="900">U</text>
      </svg>`;
  } else if (feature.category === 'pillar') {
    // OpenFireMap O: red circle with inner highlight ring & bold O
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
        <circle cx="14" cy="14" r="11.5" fill="#b91c1c" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
        <circle cx="14" cy="14" r="8.5" fill="none" stroke="#fecaca" stroke-width="1"/>
        <text x="14" y="18.3" text-anchor="middle" fill="#ffffff" font-family="ui-sans-serif, system-ui, sans-serif" font-size="12.5" font-weight="900">O</text>
      </svg>`;
  } else if (feature.category === 'water_tank' || feature.category === 'suction_pond') {
    // OpenFireMap Blue Water Supply (Z = Zisterne/Tank, S = Saugstelle/Teich)
    const fill = feature.category === 'water_tank' ? '#0284c7' : '#2563eb';
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
        <rect x="2.5" y="2.5" width="23" height="23" rx="6" fill="${fill}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
        <text x="14" y="18.5" text-anchor="middle" fill="#ffffff" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="900">${meta.symbol}</text>
      </svg>`;
  } else if (feature.category === 'defibrillator') {
    // OpenFireMap Green AED
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="4" width="24" height="20" rx="5" fill="#16a34a" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
        <text x="14" y="17.5" text-anchor="middle" fill="#ffffff" font-family="ui-sans-serif, system-ui, sans-serif" font-size="9.5" font-weight="900">AED</text>
      </svg>`;
  } else {
    // Wall (W), Dry (Ø), Other (H)
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
        <circle cx="14" cy="14" r="11.5" fill="${meta.colorHex}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
        <text x="14" y="18.5" text-anchor="middle" fill="#ffffff" font-family="ui-sans-serif, system-ui, sans-serif" font-size="12.5" font-weight="900">${meta.symbol}</text>
      </svg>`;
  }

  return L.divIcon({
    html: svgContent,
    className: 'bg-transparent border-0',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function buildStationIcon(shortName: string): L.DivIcon {
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <div style="background:#1d4ed8;color:#ffffff;border:2px solid #ffffff;border-radius:6px;padding:2px 6px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.45);">
        FW ${shortName}
      </div>
    </div>`;
  return L.divIcon({
    html,
    className: 'bg-transparent border-0',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

interface MiniMunicipalityMapProps {
  config: MunicipalityMapConfig;
  features: HydrantFeature[];
}

const MiniMunicipalityMap: React.FC<MiniMunicipalityMapProps> = ({ config, features }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const dotsLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [config.centerLat, config.centerLng],
      zoom: config.previewZoom,
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
    }).addTo(map);

    // Subtle municipal boundary box preview
    L.rectangle(config.bounds, {
      color: '#2563eb',
      weight: 1.5,
      dashArray: '4 4',
      fillColor: '#3b82f6',
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(map);

    // Feuerwehr station marker
    L.circleMarker([config.stationLat, config.stationLng], {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: '#1d4ed8',
      fillOpacity: 1,
      interactive: false,
    }).addTo(map);

    const dotsLayer = L.layerGroup().addTo(map);
    dotsLayerRef.current = dotsLayer;
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      dotsLayerRef.current = null;
    };
  }, [config]);

  useEffect(() => {
    const layer = dotsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const f of features) {
      const fill = isHydrantCategory(f.category)
        ? '#dc2626'
        : isWaterSourceCategory(f.category)
          ? '#0284c7'
          : '#16a34a';

      L.circleMarker([f.lat, f.lng], {
        radius: 3.5,
        color: '#ffffff',
        weight: 1,
        fillColor: fill,
        fillOpacity: 0.95,
        interactive: false,
      }).addTo(layer);
    }
  }, [features]);

  return (
    <div className="relative h-44 w-full bg-[#080e1d] overflow-hidden border-b border-slate-800/90">
      <div ref={containerRef} className="h-full w-full pointer-events-none z-0" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1224]/70 via-transparent to-transparent pointer-events-none z-10" />
      <div className="absolute top-2.5 left-2.5 z-20 px-2 py-0.5 rounded bg-[#050914]/85 border border-slate-700/80 text-[10px] font-bold text-sky-300 backdrop-blur-sm">
        OpenFireMap · Kartenausschnitt
      </div>
      <div className="absolute bottom-2.5 right-2.5 z-20 px-2.5 py-1 rounded-md bg-blue-600/95 text-white text-[11px] font-bold shadow-md flex items-center gap-1">
        <MapPin className="w-3 h-3" />
        Gebiet öffnen
      </div>
    </div>
  );
};

interface DetailHydrantMapProps {
  area: LocalBrigadeId | 'amt';
  activeTenant: TenantConfig;
  config: MunicipalityMapConfig | null;
  features: HydrantFeature[];
  baseLayerId: BaseLayerId;
  showStations: boolean;
  showSurroundingStations: boolean;
  showRadius100: boolean;
  showRadius200: boolean;
  selectedFeature: HydrantFeature | null;
  flyTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  onSelectFeature: (feature: HydrantFeature) => void;
  onViewportChange: (center: { lat: number; lng: number; zoom: number }) => void;
}

function buildSurroundingStationIcon(label: string): L.DivIcon {
  const safe = label.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
    <div style="padding:2px 6px;border-radius:4px;background:rgba(34,10,13,0.95);color:#fecaca;border:1px solid #ef4444;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,0.45);">${safe}</div>
    <div style="width:9px;height:9px;border-radius:9999px;background:#ef4444;border:2px solid #ffffff;margin-top:-2px;"></div>
  </div>`;
  return L.divIcon({
    html,
    className: 'bg-transparent border-0',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

const DetailHydrantMap: React.FC<DetailHydrantMapProps> = ({
  area,
  activeTenant,
  config,
  features,
  baseLayerId,
  showStations,
  showSurroundingStations,
  showRadius100,
  showRadius200,
  selectedFeature,
  flyTarget,
  onSelectFeature,
  onViewportChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const hydrantLayerRef = useRef<L.LayerGroup | null>(null);
  const stationLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const boundsLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = config ? config.centerLat : activeTenant.centerLat;
    const initialLng = config ? config.centerLng : activeTenant.centerLng;
    const initialZoom = config ? config.detailZoom : Math.max(activeTenant.defaultZoom, 12);

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
      zoomControl: true,
    });

    const base = BASE_TILE_LAYERS[baseLayerId];
    tileLayerRef.current = L.tileLayer(base.url, {
      attribution: base.attribution,
      maxZoom: base.maxZoom,
    }).addTo(map);

    boundsLayerRef.current = L.layerGroup().addTo(map);
    radiusLayerRef.current = L.layerGroup().addTo(map);
    stationLayerRef.current = L.layerGroup().addTo(map);
    hydrantLayerRef.current = L.layerGroup().addTo(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      onViewportChange({ lat: c.lat, lng: c.lng, zoom: map.getZoom() });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      hydrantLayerRef.current = null;
      stationLayerRef.current = null;
      radiusLayerRef.current = null;
      boundsLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch Base Tile Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const base = BASE_TILE_LAYERS[baseLayerId];
    tileLayerRef.current = L.tileLayer(base.url, {
      attribution: base.attribution,
      maxZoom: base.maxZoom,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [baseLayerId]);

  // Refocus & draw boundary when switching municipality
  useEffect(() => {
    const map = mapRef.current;
    const bLayer = boundsLayerRef.current;
    if (!map || !bLayer) return;

    bLayer.clearLayers();

    if (config) {
      L.rectangle(config.bounds, {
        color: '#2563eb',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#3b82f6',
        fillOpacity: 0.03,
        interactive: false,
      }).addTo(bLayer);

      map.flyTo([config.centerLat, config.centerLng], config.detailZoom, {
        duration: 0.6,
      });
    } else {
      map.flyTo(
        [activeTenant.centerLat, activeTenant.centerLng],
        Math.max(activeTenant.defaultZoom, 12),
        {
          duration: 0.6,
        }
      );
    }
  }, [area, config, activeTenant.id, activeTenant.centerLat, activeTenant.centerLng, activeTenant.defaultZoom]);

  // Handle explicit Ortsteil / Hydrant fly-to
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    map.flyTo([flyTarget.lat, flyTarget.lng], flyTarget.zoom, { duration: 0.55 });
  }, [flyTarget]);

  // Render Feuerwehr stations (blue) & 15-km surrounding stations (red) for the active Amt / Stadt / Gemeinde
  useEffect(() => {
    const layer = stationLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showStations && !showSurroundingStations) return;

    const { ownStations, surroundingStations } = getStationsForTenant(activeTenant, 15);

    if (showSurroundingStations) {
      for (const ext of surroundingStations) {
        const badgeLabel = ext.stationType === 'BF' ? ext.shortName : `FW ${ext.shortName}`;
        L.marker([ext.lat, ext.lng], {
          icon: buildSurroundingStationIcon(badgeLabel),
          zIndexOffset: 150,
        })
          .bindTooltip(
            `${ext.name} (${ext.tenantName} · ca. ${ext.distanceKm.toFixed(1)} km)`,
            { direction: 'top', offset: [0, -12] }
          )
          .addTo(layer);
      }
    }

    if (showStations) {
      for (const st of ownStations) {
        L.marker([st.lat, st.lng], {
          icon: buildStationIcon(st.shortName),
          zIndexOffset: 220,
        })
          .bindTooltip(`${st.name} · ${st.address}`, { direction: 'top', offset: [0, -12] })
          .addTo(layer);
      }
    }
  }, [showStations, showSurroundingStations, activeTenant]);

  // Render Hydrant & Water Supply Markers
  useEffect(() => {
    const layer = hydrantLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const feature of features) {
      const isSelected = selectedFeature?.id === feature.id;
      const marker = L.marker([feature.lat, feature.lng], {
        icon: buildOpenFireMapIcon(feature, isSelected),
        zIndexOffset: isSelected ? 600 : 100,
      });

      const details = [feature.diameter, feature.volume, feature.flowRate]
        .filter(Boolean)
        .join(' · ');
      const tooltipText = details ? `${feature.title} (${details})` : feature.title;

      marker.bindTooltip(tooltipText, {
        direction: 'top',
        offset: [0, -12],
      });

      marker.on('click', () => {
        onSelectFeature(feature);
      });

      marker.addTo(layer);
    }
  }, [features, selectedFeature, onSelectFeature]);

  // Render OpenFireMap 100 m / 200 m Hose Radius Circles around selected hydrant
  useEffect(() => {
    const layer = radiusLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (!selectedFeature) return;

    if (showRadius200) {
      L.circle([selectedFeature.lat, selectedFeature.lng], {
        radius: 200,
        color: '#38bdf8',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#38bdf8',
        fillOpacity: 0.05,
        interactive: false,
      }).addTo(layer);
    }

    if (showRadius100) {
      L.circle([selectedFeature.lat, selectedFeature.lng], {
        radius: 100,
        color: '#ef4444',
        weight: 2,
        dashArray: '5 5',
        fillColor: '#ef4444',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(layer);
    }
  }, [selectedFeature, showRadius100, showRadius200]);

  return (
    <div className="relative h-[540px] sm:h-[620px] w-full rounded-xl overflow-hidden border border-slate-800/90 bg-[#080e1d]">
      <div ref={containerRef} className="h-full w-full z-0" />
    </div>
  );
};

interface HydrantMapViewProps {
  activeTenant: TenantConfig;
}

export const HydrantMapView: React.FC<HydrantMapViewProps> = ({ activeTenant }) => {
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;
  const [selectedArea, setSelectedArea] = useState<SelectedArea>(isWarnowWest ? null : 'amt');
  const [features, setFeatures] = useState<HydrantFeature[]>(
    () => getCachedTenantHydrants(activeTenant.id)?.features || []
  );
  const [fetchedAt, setFetchedAt] = useState<number | null>(
    () => getCachedTenantHydrants(activeTenant.id)?.fetchedAt || null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detail map states
  const [baseLayerId, setBaseLayerId] = useState<BaseLayerId>('osm');
  const [enabledCategories, setEnabledCategories] = useState<Record<HydrantCategory, boolean>>({
    underground: true,
    pillar: true,
    wall: true,
    dry: true,
    hydrant_other: true,
    water_tank: true,
    suction_pond: true,
    defibrillator: true,
  });
  const { ownStations, surroundingStations } = useMemo(
    () => getStationsForTenant(activeTenant, 15),
    [activeTenant]
  );
  const [showStations, setShowStations] = useState(true);
  const [showSurroundingStations, setShowSurroundingStations] = useState(true);
  const [showRadius100, setShowRadius100] = useState(true);
  const [showRadius200, setShowRadius200] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<HydrantFeature | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [viewport, setViewport] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: activeTenant.centerLat,
    lng: activeTenant.centerLng,
    zoom: Math.max(activeTenant.defaultZoom, 12),
  });
  const requestSeqRef = useRef(0);

  const loadHydrants = useCallback(
    async (force = false) => {
      const reqId = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchTenantHydrants(activeTenant, force);
        if (requestSeqRef.current !== reqId) return;
        setFeatures(res.features);
        setFetchedAt(res.fetchedAt);
      } catch (err) {
        if (requestSeqRef.current !== reqId) return;
        setError(
          err instanceof Error
            ? err.message
            : 'OpenStreetMap / OpenFireMap-Daten konnten nicht geladen werden.'
        );
      } finally {
        if (requestSeqRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    [activeTenant]
  );

  useEffect(() => {
    const isWW = activeTenant.id === DEFAULT_TENANT_ID;
    const cached = getCachedTenantHydrants(activeTenant.id);
    setFeatures(cached?.features || []);
    setFetchedAt(cached?.fetchedAt || null);
    setSelectedFeature(null);
    setListSearch('');
    setShowStations(true);
    setShowSurroundingStations(true);
    setSelectedArea(isWW ? null : 'amt');
    setViewport({
      lat: activeTenant.centerLat,
      lng: activeTenant.centerLng,
      zoom: Math.max(activeTenant.defaultZoom, 12),
    });
    void loadHydrants(false);
  }, [activeTenant.id, activeTenant.centerLat, activeTenant.centerLng, activeTenant.defaultZoom, loadHydrants]);

  // Group features by municipality (for Amt Warnow-West overview cards)
  const featuresByMunicipality = useMemo(() => {
    const grouped: Record<LocalBrigadeId, HydrantFeature[]> = {
      kritzmow: [],
      elmenhorst: [],
      lambrechtshagen: [],
      papendorf: [],
      poelchow: [],
      staebelow: [],
      ziesendorf: [],
    };
    if (!isWarnowWest) return grouped;
    for (const f of features) {
      const bucket = grouped[f.municipalityId as LocalBrigadeId];
      if (bucket) bucket.push(f);
    }
    return grouped;
  }, [features, isWarnowWest]);

  const activeConfig = useMemo(
    () =>
      isWarnowWest && selectedArea && selectedArea !== 'amt'
        ? MUNICIPALITY_MAP_CONFIGS.find((m) => m.id === selectedArea) || null
        : null,
    [selectedArea, isWarnowWest]
  );

  // Features belonging to active view (all features shown on map for context, or filtered by category)
  const areaFeatures = useMemo(() => {
    if (!selectedArea || selectedArea === 'amt') return features;
    return featuresByMunicipality[selectedArea] || [];
  }, [selectedArea, features, featuresByMunicipality]);

  const visibleMapFeatures = useMemo(() => {
    // On the detail map, render all enabled Amt features so hydrants right over a municipal border remain visible too
    return features.filter((f) => enabledCategories[f.category]);
  }, [features, enabledCategories]);

  const filteredAreaList = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return areaFeatures.filter((f) => {
      if (!enabledCategories[f.category]) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        (f.diameter || '').toLowerCase().includes(q) ||
        (f.volume || '').toLowerCase().includes(q) ||
        (f.position || '').toLowerCase().includes(q) ||
        (f.ref || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        HYDRANT_CATEGORY_META[f.category].label.toLowerCase().includes(q)
      );
    });
  }, [areaFeatures, enabledCategories, listSearch]);

  const categoryCountsInArea = useMemo(() => {
    const counts: Record<HydrantCategory, number> = {
      underground: 0,
      pillar: 0,
      wall: 0,
      dry: 0,
      hydrant_other: 0,
      water_tank: 0,
      suction_pond: 0,
      defibrillator: 0,
    };
    for (const f of areaFeatures) {
      counts[f.category] += 1;
    }
    return counts;
  }, [areaFeatures]);

  const totalStats = useMemo(() => {
    let hydrants = 0;
    let waterSources = 0;
    let aeds = 0;
    for (const f of features) {
      if (isHydrantCategory(f.category)) hydrants += 1;
      else if (isWaterSourceCategory(f.category)) waterSources += 1;
      else if (f.category === 'defibrillator') aeds += 1;
    }
    return { hydrants, waterSources, aeds };
  }, [features]);

  const handleOpenArea = (area: LocalBrigadeId | 'amt') => {
    setSelectedArea(area);
    setSelectedFeature(null);
    setListSearch('');
    const cfg =
      isWarnowWest && area !== 'amt'
        ? MUNICIPALITY_MAP_CONFIGS.find((m) => m.id === area)
        : null;
    setViewport({
      lat: cfg ? cfg.centerLat : activeTenant.centerLat,
      lng: cfg ? cfg.centerLng : activeTenant.centerLng,
      zoom: cfg ? cfg.detailZoom : Math.max(activeTenant.defaultZoom, 12),
    });
  };

  const handleSelectFeatureFromList = (feature: HydrantFeature) => {
    setSelectedFeature(feature);
    setFlyTarget({
      lat: feature.lat,
      lng: feature.lng,
      zoom: 17,
      nonce: Date.now(),
    });
  };

  const toggleCategory = (cat: HydrantCategory) => {
    setEnabledCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const handleCopyCoordinates = async (lat: number, lng: number) => {
    try {
      await navigator.clipboard.writeText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const formattedUpdated = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    : null;

  // ===================== VIEW 1: GEMEINDE-ÜBERSICHT (AMT WARNOW-WEST) =====================
  if (isWarnowWest && !selectedArea) {
    return (
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
              <Droplets className="w-4 h-4" />
              Löschwasserversorgung · OpenFireMap / OpenStreetMap
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Hydranten Karte
            </h1>
            <p className="text-sm text-slate-400 max-w-3xl">
              Wählen Sie eine der 7 amtsangehörigen Gemeinden im Amt Warnow-West aus, um die
              interaktive Hydranten- und Löschwasserkarte mit Unterflur- (U) und Überflurhydranten
              (O), Zisternen (Z), Saugstellen (S) sowie 100-Meter-Schlauchradius zu öffnen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenArea('amt')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              Gesamtamt-Karte öffnen
            </button>
            <button
              type="button"
              onClick={() => void loadHydrants(true)}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1224] border border-slate-700/80 text-slate-200 hover:bg-[#121d38] transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Lade OpenFireMap...' : 'Daten aktualisieren'}
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Hydranten im Amtsgebiet</div>
              <div className="text-2xl font-bold text-white tabular-nums mt-0.5">
                {loading && features.length === 0 ? '...' : totalStats.hydrants}
              </div>
              <div className="text-[11px] text-red-300 mt-0.5">Unterflur (U) &amp; Überflur (O)</div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 flex items-center justify-center font-black text-sm">
              U/O
            </div>
          </div>

          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Löschwasser-Entnahmestellen</div>
              <div className="text-2xl font-bold text-white tabular-nums mt-0.5">
                {loading && features.length === 0 ? '...' : totalStats.waterSources}
              </div>
              <div className="text-[11px] text-sky-300 mt-0.5">Zisternen (Z), Teiche &amp; Saugstellen (S)</div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-400 flex items-center justify-center">
              <Waves className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Defibrillatoren (AED)</div>
              <div className="text-2xl font-bold text-white tabular-nums mt-0.5">
                {loading && features.length === 0 ? '...' : totalStats.aeds}
              </div>
              <div className="text-[11px] text-emerald-300 mt-0.5">
                {formattedUpdated ? `Stand: ${formattedUpdated} Uhr (OSM)` : 'Live-Abruf OpenStreetMap'}
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-black text-xs">
              AED
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-amber-200 leading-relaxed">
              <strong className="font-bold">Hinweis zur Live-Abfrage: </strong>
              {error} Die Gemeinde-Karten bleiben weiterhin nutzbar – Sie können den Abruf jederzeit
              erneut starten oder direkt auf OpenFireMap wechseln.
            </div>
            <button
              type="button"
              onClick={() => void loadHydrants(true)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/20 border border-amber-500/50 text-amber-200 hover:bg-amber-500/30 whitespace-nowrap self-start sm:self-auto"
            >
              Erneut laden
            </button>
          </div>
        )}

        {/* 7 Individual Municipality Cards with Mini Map Cutouts */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {MUNICIPALITY_MAP_CONFIGS.map((m) => {
            const list = featuresByMunicipality[m.id] || [];
            const hydrantCount = list.filter((f) => isHydrantCategory(f.category)).length;
            const waterCount = list.filter((f) => isWaterSourceCategory(f.category)).length;
            const aedCount = list.filter((f) => f.category === 'defibrillator').length;

            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenArea(m.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenArea(m.id);
                  }
                }}
                className="group bg-[#0b1224] border border-slate-800/90 hover:border-blue-500/70 rounded-xl overflow-hidden transition-all cursor-pointer flex flex-col focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {/* Live Mini Map Cutout */}
                <MiniMunicipalityMap config={m} features={list} />

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-white group-hover:text-sky-300 transition-colors">
                          {m.name}
                        </h2>
                        <div className="text-xs text-slate-400">{m.brigadeName}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-bold tabular-nums shrink-0">
                        {hydrantCount} Hydr.
                      </span>
                    </div>

                    {/* Districts */}
                    <div className="flex flex-wrap gap-1">
                      {m.districts.map((d) => (
                        <span
                          key={d.name}
                          className="px-2 py-0.5 text-[11px] rounded bg-[#080e1d] border border-slate-800 text-slate-300"
                        >
                          {d.name}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">{m.waterNotes}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3 text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        {hydrantCount} Hydranten
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-500" />
                        {waterCount} Entnahme
                      </span>
                      {aedCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          {aedCount} AED
                        </span>
                      )}
                    </div>
                    <span className="font-semibold text-sky-400 group-hover:text-sky-300 whitespace-nowrap">
                      Karte öffnen →
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* OpenFireMap Legend Footer */}
        <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <span className="font-bold text-white">OpenFireMap-Symbolik:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-red-600 text-white font-black text-[10px] inline-flex items-center justify-center border border-white">
                U
              </span>
              Unterflurhydrant
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-red-700 text-white font-black text-[10px] inline-flex items-center justify-center border border-white">
                O
              </span>
              Überflurhydrant
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-sky-600 text-white font-black text-[10px] inline-flex items-center justify-center border border-white">
                Z
              </span>
              Zisterne / Behälter
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded bg-blue-600 text-white font-black text-[10px] inline-flex items-center justify-center border border-white">
                S
              </span>
              Saugstelle / Teich
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="px-1.5 h-5 rounded bg-emerald-600 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                AED
              </span>
              Defibrillator
            </span>
          </div>

          <a
            href={getOpenFireMapUrl(activeTenant.centerLat, activeTenant.centerLng, 12)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-300 bg-[#080e1d] border border-slate-700 hover:border-sky-500 rounded-lg transition-colors whitespace-nowrap self-start md:self-auto"
          >
            Original openfiremap.org öffnen
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  // ===================== VIEW 2: DETAILKARTE (OPENFIREMAP) =====================
  const detailTitle = activeConfig ? activeConfig.name : activeTenant.name;
  const detailSubtitle = activeConfig
    ? `${activeConfig.brigadeName} · ${activeConfig.stationAddress}`
    : activeTenant.municipalities.length > 0
      ? `${activeTenant.municipalities.join(', ')}${formattedUpdated ? ` · Stand ${formattedUpdated} Uhr (OSM)` : ''}`
      : `Löschwasserversorgung & Hydranten im Gebiet ${activeTenant.name}`;

  return (
    <div className="space-y-4">
      {/* Top Bar: Back Button + Municipality Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          {isWarnowWest && (
            <button
              type="button"
              onClick={() => setSelectedArea(null)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1224] border border-slate-700/80 text-slate-200 hover:bg-[#121d38] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Alle Gemeinden
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-white leading-tight truncate">
              Hydrantenkarte · {detailTitle}
            </h1>
            <div className="text-xs text-slate-400 truncate">{detailSubtitle}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadHydrants(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0b1224] border border-slate-700/80 text-slate-200 hover:bg-[#121d38] transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${loading ? 'animate-spin' : ''}`} />
            OSM neu laden
          </button>
          <a
            href={getOpenFireMapUrl(viewport.lat, viewport.lng, Math.max(viewport.zoom, 14))}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
          >
            Auf openfiremap.org öffnen
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Quick Municipality / Fire Station Switcher Strip */}
      {isWarnowWest ? (
        <div className="flex flex-wrap items-center gap-1.5 bg-[#0b1224] border border-slate-800/90 rounded-xl p-2">
          <button
            type="button"
            onClick={() => handleOpenArea('amt')}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              selectedArea === 'amt'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-[#121d38] hover:text-white'
            }`}
          >
            Gesamtamt
          </button>
          {MUNICIPALITY_MAP_CONFIGS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleOpenArea(m.id)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                selectedArea === m.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-[#121d38] hover:text-white'
              }`}
            >
              {m.name.replace('Gemeinde ', '')}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 bg-[#0b1224] border border-slate-800/90 rounded-xl p-2 overflow-x-auto">
          <button
            type="button"
            onClick={() =>
              setFlyTarget({
                lat: activeTenant.centerLat,
                lng: activeTenant.centerLng,
                zoom: Math.max(activeTenant.defaultZoom, 12),
                nonce: Date.now(),
              })
            }
            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white whitespace-nowrap shrink-0"
          >
            {activeTenant.shortName} (Gesamt)
          </button>
          {ownStations.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() =>
                setFlyTarget({
                  lat: st.lat,
                  lng: st.lng,
                  zoom: 15,
                  nonce: Date.now(),
                })
              }
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg text-slate-300 hover:bg-[#121d38] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              FW {st.shortName}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-200 leading-relaxed">
            <strong className="font-bold">Hinweis zur Live-Abfrage: </strong>
            {error}
          </div>
          <button
            type="button"
            onClick={() => void loadHydrants(true)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/20 border border-amber-500/50 text-amber-200 hover:bg-amber-500/30 whitespace-nowrap self-start sm:self-auto"
          >
            Erneut laden
          </button>
        </div>
      )}

      {/* Ortsteil Quick-Jump & Map Layer Controls */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Ortsteile */}
          {activeConfig ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 mr-1">
                Ortsteil anfliegen:
              </span>
              <button
                type="button"
                onClick={() =>
                  setFlyTarget({
                    lat: activeConfig.centerLat,
                    lng: activeConfig.centerLng,
                    zoom: activeConfig.detailZoom,
                    nonce: Date.now(),
                  })
                }
                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-[#080e1d] border border-slate-700 text-sky-300 hover:border-sky-500 transition-colors"
              >
                Gesamte Gemeinde
              </button>
              {activeConfig.districts.map((d) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() =>
                    setFlyTarget({
                      lat: d.lat,
                      lng: d.lng,
                      zoom: d.zoom,
                      nonce: Date.now(),
                    })
                  }
                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#080e1d] border border-slate-700/80 text-slate-200 hover:border-blue-500 hover:text-white transition-colors"
                >
                  {d.name}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-300 font-medium">
              {totalStats.hydrants} Hydranten · {totalStats.waterSources} Entnahmestellen ·{' '}
              {totalStats.aeds} AED im Gebiet {activeTenant.name}
            </div>
          )}

          {/* Base Layer & Hose Radius Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 bg-[#050914] border border-slate-800 rounded-lg">
              <Layers className="w-3.5 h-3.5 text-slate-400 mx-2" />
              {(Object.keys(BASE_TILE_LAYERS) as BaseLayerId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBaseLayerId(id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                    baseLayerId === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {BASE_TILE_LAYERS[id].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowRadius100((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                showRadius100
                  ? 'bg-red-500/15 border-red-500/50 text-red-300'
                  : 'bg-[#080e1d] border-slate-700 text-slate-400'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              100 m Radius
            </button>

            <button
              type="button"
              onClick={() => setShowRadius200((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                showRadius200
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                  : 'bg-[#080e1d] border-slate-700 text-slate-400'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              200 m Radius
            </button>
          </div>
        </div>

        {/* OpenFireMap Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
          {(Object.keys(HYDRANT_CATEGORY_META) as HydrantCategory[]).map((cat) => {
            const meta = HYDRANT_CATEGORY_META[cat];
            const active = enabledCategories[cat];
            const count = categoryCountsInArea[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                  active
                    ? meta.badgeClass
                    : 'bg-[#050914] border-slate-800 text-slate-500 line-through'
                }`}
              >
                <span>{meta.shortLabel}</span>
                <span className="font-mono text-[10px] opacity-85">({count})</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowStations((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
              showStations
                ? 'bg-blue-600/20 border-blue-500/50 text-sky-300'
                : 'bg-[#050914] border-slate-800 text-slate-500 line-through'
            }`}
          >
            <Flame className="w-3 h-3" />
            Feuerwachen ({ownStations.length})
          </button>
          <button
            type="button"
            onClick={() => setShowSurroundingStations((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
              showSurroundingStations
                ? 'bg-red-600/20 border-red-500/50 text-red-300'
                : 'bg-[#050914] border-slate-800 text-slate-500 line-through'
            }`}
          >
            <Flame className="w-3 h-3" />
            Umkreis 15 km ({surroundingStations.length})
          </button>
        </div>
      </div>

      {/* Main Split: Interactive Map (Left) + Hydrant Inspector & List (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          <DetailHydrantMap
            area={selectedArea || 'amt'}
            activeTenant={activeTenant}
            config={activeConfig}
            features={visibleMapFeatures}
            baseLayerId={baseLayerId}
            showStations={showStations}
            showSurroundingStations={showSurroundingStations}
            showRadius100={showRadius100}
            showRadius200={showRadius200}
            selectedFeature={selectedFeature}
            flyTarget={flyTarget}
            onSelectFeature={setSelectedFeature}
            onViewportChange={setViewport}
          />

          {/* Compact OpenFireMap Legend */}
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-300">
            <span className="font-bold text-white">Legende:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-red-600 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                U
              </span>
              Unterflur
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-red-700 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                O
              </span>
              Überflur
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-orange-500 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                W
              </span>
              Wand
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-rose-600 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                Ø
              </span>
              Trocken
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-sky-600 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                Z
              </span>
              Zisterne / Behälter
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-blue-600 text-white font-black text-[9px] inline-flex items-center justify-center border border-white">
                S
              </span>
              Saugstelle / Teich
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="px-1 h-4 rounded bg-emerald-600 text-white font-black text-[8px] inline-flex items-center justify-center border border-white">
                AED
              </span>
              Defibrillator
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              Klick auf Hydrant = 100 m / 200 m Schlauchradius
            </span>
          </div>
        </div>

        {/* Right Column: Selected Hydrant Details + Searchable List */}
        <div className="lg:col-span-4 space-y-4">
          {/* Selected Hydrant Inspector */}
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Ausgewählte Entnahmestelle
              </span>
              {selectedFeature && (
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded border ${
                    HYDRANT_CATEGORY_META[selectedFeature.category].badgeClass
                  }`}
                >
                  {HYDRANT_CATEGORY_META[selectedFeature.category].shortLabel}
                </span>
              )}
            </div>

            {selectedFeature ? (
              <div className="space-y-3">
                <div>
                  <h2 className="text-base font-bold text-white">{selectedFeature.title}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {HYDRANT_CATEGORY_META[selectedFeature.category].description}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#080e1d] border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400">Nennweite / Durchmesser</div>
                    <div className="font-bold text-white mt-0.5">
                      {selectedFeature.diameter || 'Nicht hinterlegt'}
                    </div>
                  </div>
                  <div className="bg-[#080e1d] border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400">Fassungsvermögen / Menge</div>
                    <div className="font-bold text-white mt-0.5">
                      {selectedFeature.volume || selectedFeature.flowRate || 'Ortsnetz / k. A.'}
                    </div>
                  </div>
                  <div className="bg-[#080e1d] border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400">Lage / Position</div>
                    <div className="font-semibold text-slate-200 mt-0.5">
                      {selectedFeature.position || 'Keine Angabe'}
                    </div>
                  </div>
                  <div className="bg-[#080e1d] border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400">Kennung / Druck</div>
                    <div className="font-semibold text-slate-200 mt-0.5">
                      {selectedFeature.ref || selectedFeature.pressure || '—'}
                    </div>
                  </div>
                </div>

                {selectedFeature.description && (
                  <div className="p-2.5 rounded-lg bg-[#080e1d] border border-slate-800 text-xs text-slate-300">
                    <span className="font-semibold text-white">Hinweis: </span>
                    {selectedFeature.description}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#050914] border border-slate-800 text-[11px] font-mono text-slate-300">
                  <span>
                    {selectedFeature.lat.toFixed(5)}, {selectedFeature.lng.toFixed(5)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCoordinates(selectedFeature.lat, selectedFeature.lng)}
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-sans font-semibold"
                  >
                    {copiedCoords ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Kopiert
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopieren
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${selectedFeature.lat},${selectedFeature.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Anfahrt starten
                  </a>
                  <a
                    href={getOpenFireMapUrl(selectedFeature.lat, selectedFeature.lng, 18)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#080e1d] border border-slate-700 hover:border-sky-500 text-slate-200 transition-colors"
                  >
                    OpenFireMap
                    <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="py-5 text-center space-y-1.5">
                <Target className="w-7 h-7 text-slate-500 mx-auto" />
                <div className="text-xs font-semibold text-slate-200">
                  Hydrant oder Entnahmestelle auf der Karte anklicken
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Zeigt sofort Nennweite (DN), Bauart, Koordinaten sowie den 100 m / 200 m
                  Schlauchradius nach OpenFireMap an.
                </p>
              </div>
            )}
          </div>

          {/* Searchable Municipality Hydrant List */}
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="p-3 border-b border-slate-800/90 bg-[#080e1d] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Einträge im Gebiet ({filteredAreaList.length})
                </span>
                {loading && <span className="text-[11px] text-sky-400">Lädt...</span>}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="Nach Typ, DN 100, Zisterne, Teich suchen..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#050914] border border-slate-700/80 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-800/70">
              {filteredAreaList.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">
                  {loading
                    ? 'Hydranten werden aus OpenStreetMap geladen...'
                    : 'Keine passenden Einträge für den aktuellen Filter im Gemeindegebiet gefunden.'}
                </div>
              ) : (
                filteredAreaList.slice(0, 150).map((item) => {
                  const meta = HYDRANT_CATEGORY_META[item.category];
                  const isSel = selectedFeature?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectFeatureFromList(item)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                        isSel ? 'bg-blue-600/20' : 'hover:bg-[#111b33]/70'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-md border font-black text-[11px] flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.symbol}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {item.title}
                          {item.diameter ? ` · ${item.diameter}` : ''}
                          {item.volume ? ` · ${item.volume}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.position || item.description || `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
