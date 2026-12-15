import React, { useEffect, useRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getBrigadeById } from '../data/warnowWest';
import { SurroundingFireStation, TenantFireStation } from '../data/fireStationsCatalog';
import { RegionalHospitalWithDistance } from '../data/manvCatalog';
import { DrawingPoint, MapDrawing, TacticalMarker, Vehicle } from '../types';
import { buildMarkerVehicleMap, stripVehicleIdTag } from '../lib/vehicleBinding';
import { isSafeVehicleImageUrl } from '../lib/vehicleImage';
import { TacticalSymbolSvg, getTacticalSymbol } from './TacticalSymbolSvg';

export type TacticalMapTypeId = 'hybrid' | 'roadmap' | 'satellite' | 'terrain';
export type PixelToLatLngFn = (
  x: number,
  y: number,
  width: number,
  height: number
) => DrawingPoint | null;

export type TacticalSurfaceMode = 'map' | 'whiteboard';

interface LeafletTacticalMapCanvasProps {
  surfaceMode?: TacticalSurfaceMode;
  showWhiteboardGrid?: boolean;
  mapTypeId: TacticalMapTypeId;
  initialCenter?: [number, number];
  initialZoom?: number;
  penMode: boolean;
  cameraTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  pixelToLatLngRef: React.MutableRefObject<PixelToLatLngFn | null>;
  drawings: MapDrawing[];
  selectedDrawingId: string | null;
  markers: TacticalMarker[];
  vehicles: Vehicle[];
  selectedMarkerId: string | null;
  ownStations: TenantFireStation[];
  surroundingStations: SurroundingFireStation[];
  showStations: boolean;
  showSurroundingStations: boolean;
  hospitals?: RegionalHospitalWithDistance[];
  showHospitals?: boolean;
  measureMode?: boolean;
  measurePoints?: DrawingPoint[];
  onMapClickCoords: (lat: number, lng: number) => void;
  onSelectDrawing: (id: string) => void;
  onSelectMarker: (marker: TacticalMarker) => void;
  onMoveMarker: (marker: TacticalMarker, lat: number, lng: number) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createBaseLayers(mapTypeId: TacticalMapTypeId): L.TileLayer[] {
  if (mapTypeId === 'satellite') {
    return [
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri World Imagery',
          maxZoom: 19,
        }
      ),
    ];
  }

  if (mapTypeId === 'hybrid') {
    return [
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri World Imagery',
          maxZoom: 19,
        }
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          pane: 'overlayPane',
        }
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          pane: 'overlayPane',
        }
      ),
    ];
  }

  if (mapTypeId === 'terrain') {
    return [
      L.tileLayer('https://tile.opentopomap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenTopoMap (CC-BY-SA)',
        maxZoom: 17,
      }),
    ];
  }

  return [
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap-Mitwirkende',
      maxZoom: 19,
    }),
  ];
}

function buildStationBadgeIcon(label: string, variant: 'amt' | 'external' | 'hospital'): L.DivIcon {
  const safeLabel = escapeHtml(label);
  const bg =
    variant === 'amt'
      ? '#080e1d'
      : variant === 'hospital'
        ? 'rgba(5,46,22,0.95)'
        : 'rgba(34,10,13,0.95)';
  const text =
    variant === 'amt' ? '#7dd3fc' : variant === 'hospital' ? '#86efac' : '#fecaca';
  const border =
    variant === 'amt' ? '#3b82f6' : variant === 'hospital' ? '#16a34a' : '#ef4444';
  const dot =
    variant === 'amt' ? '#3b82f6' : variant === 'hospital' ? '#22c55e' : '#ef4444';

  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
      <div style="padding:2px 7px;border-radius:4px;background:${bg};color:${text};font-size:10px;font-weight:700;border:1px solid ${border};white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.45);line-height:1.25;">
        ${safeLabel}
      </div>
      <div style="width:10px;height:10px;border-radius:9999px;background:${dot};border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.5);margin-top:-2px;"></div>
    </div>`;

  return L.divIcon({
    html,
    className: 'bg-transparent border-0',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function buildTacticalMarkerIcon(
  m: TacticalMarker,
  displayCallSign: string,
  bottomLabel: string,
  isSelected: boolean,
  customImageUrl?: string
): L.DivIcon {
  const hasCustomImage = isSafeVehicleImageUrl(customImageUrl);
  const rotationDeg = Number(m.rotation) || 0;
  const visualMarkup = hasCustomImage
    ? `<img src="${escapeHtml(customImageUrl)}" alt="${escapeHtml(bottomLabel)}" style="width:78px;height:48px;max-width:none;object-fit:contain;display:block;flex-shrink:0;transform:rotate(${rotationDeg}deg);filter:drop-shadow(0 2px 6px rgba(0,0,0,0.75));" />`
    : renderToStaticMarkup(
        <TacticalSymbolSvg
          symbolType={m.symbolType}
          badgeText={m.label}
          size={42}
          rotation={m.rotation}
        />
      );

  const safeCallSign = displayCallSign ? escapeHtml(displayCallSign) : '';
  const safeBottom = escapeHtml(bottomLabel);

  const callSignBadge = safeCallSign
    ? `<div style="margin-bottom:2px;padding:1px 6px;border-radius:4px;font-size:10px;font-family:ui-monospace,monospace;font-weight:700;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,0.5);background:${
        isSelected ? '#0ea5e9' : 'rgba(7,17,38,0.95)'
      };color:${isSelected ? '#020617' : '#7dd3fc'};border:1px solid ${
        isSelected ? '#ffffff' : 'rgba(56,189,248,0.8)'
      };">${safeCallSign}</div>`
    : '';

  const html = `
    <div style="width:max-content;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-55%);cursor:grab;">
      ${callSignBadge}
      <div style="display:flex;align-items:center;justify-content:center;flex-shrink:0;transform:${isSelected ? 'scale(1.1)' : 'scale(1)'};${
        hasCustomImage ? '' : 'filter:drop-shadow(0 2px 4px rgba(0,0,0,0.55));'
      }">
        ${visualMarkup}
      </div>
      <div style="margin-top:2px;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;color:#ffffff;white-space:nowrap;max-width:155px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,0.5);background:${
        isSelected ? '#1d4ed8' : 'rgba(8,14,29,0.95)'
      };border:1px solid ${isSelected ? '#7dd3fc' : 'rgba(59,130,246,0.6)'};">
        ${safeBottom}
      </div>
    </div>`;

  return L.divIcon({
    html,
    className: 'bg-transparent border-0',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const LeafletTacticalMapCanvas: React.FC<LeafletTacticalMapCanvasProps> = ({
  surfaceMode = 'map',
  showWhiteboardGrid = true,
  mapTypeId,
  initialCenter = [54.065, 12.055],
  initialZoom = 11,
  penMode,
  cameraTarget,
  pixelToLatLngRef,
  drawings,
  selectedDrawingId,
  markers,
  vehicles,
  selectedMarkerId,
  ownStations,
  surroundingStations,
  showStations,
  showSurroundingStations,
  hospitals = [],
  showHospitals = false,
  measureMode = false,
  measurePoints = [],
  onMapClickCoords,
  onSelectDrawing,
  onSelectMarker,
  onMoveMarker,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<L.TileLayer[]>([]);
  const drawingsLayerRef = useRef<L.LayerGroup | null>(null);
  const stationsLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const measureLayerRef = useRef<L.LayerGroup | null>(null);

  const clickHandlerRef = useRef(onMapClickCoords);
  clickHandlerRef.current = onMapClickCoords;
  const selectDrawingRef = useRef(onSelectDrawing);
  selectDrawingRef.current = onSelectDrawing;
  const selectMarkerRef = useRef(onSelectMarker);
  selectMarkerRef.current = onSelectMarker;
  const moveMarkerRef = useRef(onMoveMarker);
  moveMarkerRef.current = onMoveMarker;
  const penModeRef = useRef(penMode);
  penModeRef.current = penMode;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
      attributionControl: true,
    });

    const initialLayers = surfaceMode === 'whiteboard' ? [] : createBaseLayers(mapTypeId);
    initialLayers.forEach((layer) => layer.addTo(map));
    baseLayersRef.current = initialLayers;

    drawingsLayerRef.current = L.layerGroup().addTo(map);
    stationsLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    measureLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (penModeRef.current) return;
      clickHandlerRef.current(
        Number(ev.latlng.lat.toFixed(6)),
        Number(ev.latlng.lng.toFixed(6))
      );
    });

    pixelToLatLngRef.current = (x: number, y: number) => {
      const latLng = map.containerPointToLatLng(L.point(x, y));
      if (!latLng) return null;
      return {
        lat: Number(latLng.lat.toFixed(6)),
        lng: Number(latLng.lng.toFixed(6)),
      };
    };

    mapRef.current = map;

    const onWindowResize = () => {
      map.invalidateSize({ animate: false });
    };
    window.addEventListener('resize', onWindowResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        window.requestAnimationFrame(() => {
          mapRef.current?.invalidateSize({ animate: false });
        });
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onWindowResize);
      pixelToLatLngRef.current = null;
      map.remove();
      mapRef.current = null;
      baseLayersRef.current = [];
      drawingsLayerRef.current = null;
      stationsLayerRef.current = null;
      markersLayerRef.current = null;
      measureLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lock/unlock map dragging while penMode is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (penMode) {
      map.dragging.disable();
      map.doubleClickZoom.disable();
    } else {
      map.dragging.enable();
      map.doubleClickZoom.enable();
    }
  }, [penMode]);

  // Sync whiteboard / map surface classes and attribution visibility WITHOUT touching React className on Leaflet's mount element
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      const isWhiteboard = surfaceMode === 'whiteboard';
      container.classList.toggle('tactical-whiteboard-dots', isWhiteboard && showWhiteboardGrid);
      container.classList.toggle('tactical-whiteboard-plain', isWhiteboard && !showWhiteboardGrid);
      container.classList.toggle('tactical-map-dark', !isWhiteboard);
    }

    const attrContainer = mapRef.current?.attributionControl?.getContainer();
    if (attrContainer) {
      attrContainer.style.display = surfaceMode === 'whiteboard' ? 'none' : '';
    }
  }, [surfaceMode, showWhiteboardGrid]);

  // Switch tile layers when mapTypeId or surfaceMode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const oldLayer of baseLayersRef.current) {
      map.removeLayer(oldLayer);
    }

    if (surfaceMode === 'whiteboard') {
      baseLayersRef.current = [];
      map.invalidateSize({ animate: false });
      return;
    }

    const nextLayers = createBaseLayers(mapTypeId);
    nextLayers.forEach((layer) => {
      layer.addTo(map);
      if (layer.options.pane !== 'overlayPane') {
        layer.bringToBack();
      }
      layer.redraw();
    });
    baseLayersRef.current = nextLayers;
    map.invalidateSize({ animate: false });

    const rafId = window.requestAnimationFrame(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
        baseLayersRef.current.forEach((layer) => layer.redraw());
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [mapTypeId, surfaceMode]);

  // Camera pan/zoom updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraTarget) return;
    map.setView([cameraTarget.lat, cameraTarget.lng], cameraTarget.zoom, { animate: true });
  }, [cameraTarget]);

  // Render persisted drawings as geo-anchored polylines
  useEffect(() => {
    const layer = drawingsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const drawing of drawings) {
      if (!drawing.points || drawing.points.length < 2) continue;
      const isSelected = drawing.id === selectedDrawingId;
      const latLngs: [number, number][] = drawing.points.map((p) => [p.lat, p.lng]);
      // Ensure white strokes drawn on dark satellite maps stay clearly legible on the white sheet
      const effectiveColor =
        surfaceMode === 'whiteboard' && drawing.color.toLowerCase() === '#ffffff'
          ? '#334155'
          : drawing.color;

      const line = L.polyline(latLngs, {
        color: effectiveColor,
        opacity: isSelected ? 1 : 0.94,
        weight: isSelected ? drawing.strokeWeight + 3 : drawing.strokeWeight,
        interactive: !penMode,
      });

      if (!penMode) {
        line.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          selectDrawingRef.current(drawing.id);
        });
      }

      line.addTo(layer);
    }
  }, [drawings, selectedDrawingId, penMode, surfaceMode]);

  // Render active tenant's own fire stations (blue) & 15-km surrounding stations (red) with hover-only tooltips
  useEffect(() => {
    const layer = stationsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (showSurroundingStations) {
      for (const ext of surroundingStations) {
        const label = ext.stationType === 'BF' ? ext.shortName : `FW ${ext.shortName}`;
        const marker = L.marker([ext.lat, ext.lng], {
          icon: buildStationBadgeIcon(label, 'external'),
          zIndexOffset: 120,
        });

        const tooltipHtml = `
          <div style="min-width:210px;max-width:255px;font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.35;">
            <div style="font-size:12px;font-weight:700;color:#fca5a5;">${escapeHtml(ext.name)}</div>
            <div style="font-size:11px;color:#e2e8f0;margin-top:3px;">${escapeHtml(ext.address)}</div>
            <div style="font-size:10px;color:#94a3b8;margin-top:3px;">${escapeHtml(ext.tenantName)} · ca. ${ext.distanceKm.toFixed(1)} km entfernt</div>
            <div style="font-size:10px;color:#64748b;font-family:ui-monospace,monospace;margin-top:2px;">${ext.lat.toFixed(5)}, ${ext.lng.toFixed(5)}</div>
          </div>`;

        marker.bindTooltip(tooltipHtml, {
          direction: 'top',
          offset: [0, -24],
          opacity: 1,
          className: 'tactical-leaflet-tooltip tactical-leaflet-tooltip-red',
        });
        marker.addTo(layer);
      }
    }

    if (showStations) {
      for (const st of ownStations) {
        const label = st.stationType === 'BF' ? st.shortName : `FW ${st.shortName}`;
        const marker = L.marker([st.lat, st.lng], {
          icon: buildStationBadgeIcon(label, 'amt'),
          zIndexOffset: 240,
        });

        const risksHtml =
          st.keyRisks && st.keyRisks.length > 0
            ? `<div style="font-size:10px;color:#94a3b8;margin-top:3px;">Schwerpunkte: ${escapeHtml(st.keyRisks.join(', '))}</div>`
            : '';

        const tooltipHtml = `
          <div style="min-width:220px;max-width:260px;font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.35;">
            <div style="font-size:12px;font-weight:700;color:#7dd3fc;">${escapeHtml(st.name)}</div>
            <div style="font-size:11px;color:#e2e8f0;margin-top:3px;">${escapeHtml(st.address)}</div>
            <div style="font-size:11px;color:#cbd5e1;font-family:ui-monospace,monospace;margin-top:3px;">Funk: ${escapeHtml(st.radioPrefix)}</div>
            ${risksHtml}
          </div>`;

        marker.bindTooltip(tooltipHtml, {
          direction: 'top',
          offset: [0, -24],
          opacity: 1,
          className: 'tactical-leaflet-tooltip',
        });
        marker.addTo(layer);
      }
    }

    if (showHospitals && hospitals.length > 0) {
      for (const hosp of hospitals) {
        const label = `+ ${hosp.shortName}`;
        const marker = L.marker([hosp.lat, hosp.lng], {
          icon: buildStationBadgeIcon(label, 'hospital'),
          zIndexOffset: 260,
        });

        const tooltipHtml = `
          <div style="min-width:225px;max-width:270px;font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.35;">
            <div style="font-size:12px;font-weight:700;color:#86efac;">${escapeHtml(hosp.name)}</div>
            <div style="font-size:11px;color:#e2e8f0;margin-top:3px;">${escapeHtml(hosp.level)}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${escapeHtml(hosp.address)}</div>
            <div style="font-size:10px;color:#94a3b8;margin-top:3px;">${escapeHtml(hosp.specialties.join(' · '))}</div>
            <div style="font-size:10px;color:#7dd3fc;font-family:ui-monospace,monospace;margin-top:3px;">ca. ${hosp.distanceKm.toFixed(1)} km · ${hosp.hasHeliport ? 'RTH-Landeplatz vorhanden' : 'Bodengebunden'}</div>
          </div>`;

        marker.bindTooltip(tooltipHtml, {
          direction: 'top',
          offset: [0, -24],
          opacity: 1,
          className: 'tactical-leaflet-tooltip',
        });
        marker.addTo(layer);
      }
    }
  }, [showStations, showSurroundingStations, ownStations, surroundingStations, showHospitals, hospitals]);

  // Render placed DV 102 tactical markers (draggable, Funkkenner above symbol, hover-only detail card)
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const markerVehicleMap = buildMarkerVehicleMap(markers, vehicles);

    for (const m of markers) {
      const isSelected = selectedMarkerId === m.id;
      const matchedVehicle = markerVehicleMap.get(m.id);
      const rawCallSign = (m.callSign || '').trim();
      const matchesKnownVehicle =
        Boolean(matchedVehicle) ||
        (rawCallSign.length > 0 &&
          vehicles.some((v) => v.callSign.trim().toLowerCase() === rawCallSign.toLowerCase()));
      const displayCallSign =
        rawCallSign &&
        (matchesKnownVehicle || rawCallSign.toLowerCase() !== m.label.trim().toLowerCase())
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

      const marker = L.marker([m.lat, m.lng], {
        icon: buildTacticalMarkerIcon(
          m,
          displayCallSign,
          bottomLabel,
          isSelected,
          matchedVehicle?.imageUrl
        ),
        draggable: !penMode,
        zIndexOffset: isSelected ? 700 : 400,
      });

      const scopeText =
        m.scope === 'amt' ? 'Amtsverbund' : getBrigadeById(m.brigadeId).shortName;
      const symbolMeta = getTacticalSymbol(m.symbolType);

      const cleanNotes = stripVehicleIdTag(m.notes);

      const tooltipHtml = `
        <div style="min-width:210px;max-width:255px;font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.35;">
          ${
            displayCallSign
              ? `<div style="font-size:11px;font-family:ui-monospace,monospace;font-weight:700;color:#7dd3fc;margin-bottom:2px;">Funkkenner: ${escapeHtml(displayCallSign)}</div>`
              : ''
          }
          <div style="font-size:12px;font-weight:700;color:#ffffff;">${escapeHtml(bottomLabel)}</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${escapeHtml(symbolMeta.label)}</div>
          ${
            cleanNotes
              ? `<div style="font-size:11px;color:#cbd5e1;margin-top:4px;">${escapeHtml(cleanNotes)}</div>`
              : ''
          }
          <div style="font-size:10px;color:#94a3b8;font-family:ui-monospace,monospace;margin-top:4px;">${m.lat.toFixed(5)}, ${m.lng.toFixed(5)} · ${escapeHtml(scopeText)}</div>
        </div>`;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -34],
        opacity: 1,
        className: 'tactical-leaflet-tooltip',
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        selectMarkerRef.current(m);
      });

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        moveMarkerRef.current(m, Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      marker.addTo(layer);
    }
  }, [markers, vehicles, selectedMarkerId, penMode]);

  // Render interactive hose-line distance measurement polyline & waypoints
  useEffect(() => {
    const layer = measureLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (measurePoints.length === 0) return;

    if (measurePoints.length >= 2) {
      const latLngs: [number, number][] = measurePoints.map((p) => [p.lat, p.lng]);
      L.polyline(latLngs, {
        color: '#0284c7',
        weight: 6,
        opacity: 0.35,
        interactive: false,
      }).addTo(layer);
      L.polyline(latLngs, {
        color: '#38bdf8',
        weight: 3,
        dashArray: '10 6',
        opacity: 1,
        interactive: false,
      }).addTo(layer);
    }

    measurePoints.forEach((pt, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === measurePoints.length - 1 && measurePoints.length > 1;
      const labelText = isStart ? 'Start' : isEnd ? 'Ziel' : `P${idx + 1}`;
      const icon = L.divIcon({
        html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-8px,-50%);pointer-events:none;">
          <div style="width:14px;height:14px;border-radius:9999px;background:${isStart ? '#22c55e' : isEnd ? '#ef4444' : '#38bdf8'};border:2px solid #ffffff;box-shadow:0 2px 5px rgba(0,0,0,0.5);"></div>
          <div style="padding:1px 5px;border-radius:4px;background:rgba(7,17,38,0.94);color:#e0f2fe;font-size:10px;font-weight:700;font-family:ui-monospace,monospace;border:1px solid #38bdf8;white-space:nowrap;">${labelText}</div>
        </div>`,
        className: 'bg-transparent border-0',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([pt.lat, pt.lng], {
        icon,
        interactive: false,
        zIndexOffset: 900,
      }).addTo(layer);
    });
  }, [measurePoints]);

  const wrapperClasses =
    surfaceMode === 'whiteboard'
      ? showWhiteboardGrid
        ? 'relative w-full h-full tactical-whiteboard-dots'
        : 'relative w-full h-full tactical-whiteboard-plain'
      : 'relative w-full h-full tactical-map-dark';

  return (
    <div className={`${wrapperClasses} ${measureMode ? 'cursor-crosshair' : ''}`}>
      {/* Keep className static on Leaflet's mount element so React never strips .leaflet-container */}
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
};
