import { jsPDF } from 'jspdf';
import {
  CommandOrder,
  CommandPlan,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  TacticalMarker,
  TenantConfig,
  Vehicle,
} from '../types';
import { buildBoundMarkersMap, getVehiclePrimaryTitle, stripVehicleIdTag } from './vehicleBinding';

export interface TacticalFallbackExportPayload {
  tenant: TenantConfig;
  incident: IncidentReport | null;
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  vehicles: Vehicle[];
  commandPlan: CommandPlan | null;
  commandStructures: CommandStructureItem[];
  commandOrders: CommandOrder[];
}

const GEFAHREN_LABELS: Record<string, string> = {
  atemgifte: 'A: Atemgifte',
  angstreaktion: 'A: Angstreaktion',
  ausbreitung: 'A: Ausbreitung',
  atomar: 'A: Atomar',
  chemisch: 'C: Chemische Stoffe',
  erkrankung: 'E: Erkrankung/Verletzung',
  explosion: 'E: Explosion',
  einsturz: 'E: Einsturz/Absturz',
  elektrizitaet: 'E: Elektrizität',
};

const HEX_TO_RGB: Record<string, [number, number, number]> = {
  '#ef4444': [220, 38, 38],
  '#3b82f6': [37, 99, 235],
  '#facc15': [202, 138, 4],
  '#22c55e': [22, 163, 74],
  '#f97316': [234, 88, 12],
  '#ffffff': [71, 85, 105],
  '#0f172a': [15, 23, 42],
};

function sanitizePdfText(text: string): string {
  return (text || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCategoryRgb(category: string, symbolType: string): [number, number, number] {
  if (category === 'fuehrung' || symbolType === 'ELW') return [202, 138, 4];
  if (category === 'wasser') return [2, 132, 199];
  if (category === 'gefahren' || symbolType === 'SK') return [185, 28, 28];
  if (category === 'einheiten') return [220, 38, 38];
  if (category === 'verkehr') return [217, 119, 6];
  return [30, 41, 59];
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface ComputedMapGrid {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  widthMeters: number;
  cols: string[];
  rows: number[];
  project: (lat: number, lng: number) => { nx: number; ny: number; gridRef: string };
}

export function computeTacticalMapGrid(
  markers: TacticalMarker[],
  drawings: MapDrawing[],
  fallbackLat: number,
  fallbackLng: number
): ComputedMapGrid {
  const allLats: number[] = [];
  const allLngs: number[] = [];

  markers.forEach((m) => {
    allLats.push(m.lat);
    allLngs.push(m.lng);
  });
  drawings.forEach((d) => {
    d.points.forEach((p) => {
      allLats.push(p.lat);
      allLngs.push(p.lng);
    });
  });

  if (allLats.length === 0) {
    allLats.push(fallbackLat);
    allLngs.push(fallbackLng);
  }

  let minLat = Math.min(...allLats);
  let maxLat = Math.max(...allLats);
  let minLng = Math.min(...allLngs);
  let maxLng = Math.max(...allLngs);

  const minLatSpan = 0.0045;
  const minLngSpan = 0.008;
  const latPad = Math.max((maxLat - minLat) * 0.22, minLatSpan * 0.5);
  const lngPad = Math.max((maxLng - minLng) * 0.22, minLngSpan * 0.5);

  minLat -= latPad;
  maxLat += latPad;
  minLng -= lngPad;
  maxLng += lngPad;

  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const rows = [1, 2, 3, 4, 5, 6];
  const midLat = (minLat + maxLat) / 2;
  const widthMeters = haversineMeters(midLat, minLng, midLat, maxLng);

  const project = (lat: number, lng: number) => {
    const nx = Math.min(0.98, Math.max(0.02, (lng - minLng) / (maxLng - minLng || 1)));
    const ny = Math.min(0.98, Math.max(0.02, 1 - (lat - minLat) / (maxLat - minLat || 1)));
    const colIdx = Math.min(cols.length - 1, Math.max(0, Math.floor(nx * cols.length)));
    const rowIdx = Math.min(rows.length - 1, Math.max(0, Math.floor(ny * rows.length)));
    return {
      nx,
      ny,
      gridRef: `${cols[colIdx]}${rows[rowIdx]}`,
    };
  };

  return { minLat, maxLat, minLng, maxLng, widthMeters, cols, rows, project };
}

/**
 * Generates and downloads a high-contrast A4 Landscape PDF fallback package
 * designed for immediate transfer to magnetic boards / transparent foils (FwDV 100 / DV 102).
 */
export function exportTacticalFallbackPdf(payload: TacticalFallbackExportPayload): string {
  const {
    tenant,
    incident,
    markers,
    drawings,
    vehicles,
    commandPlan,
    commandStructures,
    commandOrders,
  } = payload;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 297
  const pageH = doc.internal.pageSize.getHeight(); // 210
  const nowStr = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const drawHeader = (subtitle: string, pageNum: number) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`Einsatzführung Online · ${tenant.name}`, 10, 7.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(subtitle, 10, 13.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const rightLine1 = incident
      ? `Einsatz: ${incident.incidentNumber} · ${incident.keyword}`
      : 'Gesamtlage / Allgemeine Rückfallkarte';
    doc.text(rightLine1, pageW - 10, 7.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(`Stand: ${nowStr} Uhr · Seite ${pageNum}`, pageW - 10, 13.2, { align: 'right' });
    doc.setTextColor(15, 23, 42);
  };

  const drawFooter = () => {
    doc.setDrawColor(203, 213, 225);
    doc.line(10, pageH - 10, pageW - 10, pageH - 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Analog-Rückfalldokument (Magnettafel / Klarsichtfolie) · Konform FwDV 100 / DV 102 · ${tenant.name}`,
      10,
      pageH - 5.5
    );
    doc.text(`Erstellt am ${nowStr} Uhr`, pageW - 10, pageH - 5.5, { align: 'right' });
    doc.setTextColor(15, 23, 42);
  };

  // ===========================================================================
  // PAGE 1: HIGH-CONTRAST TACTICAL MAP GRID (MAGNETTAFEL / FOLIE)
  // ===========================================================================
  drawHeader('ANALOG-RÜCKFALL · TAKTISCHE LAGEKARTE (RASTER A1–H6 FÜR MAGNETTAFEL / FOLIE)', 1);

  const mapX = 12;
  const mapY = 26;
  const mapW = 198;
  const mapH = 158;

  const grid = computeTacticalMapGrid(
    markers,
    drawings,
    incident?.lat ?? tenant.centerLat,
    incident?.lng ?? tenant.centerLng
  );

  // Outer Map Frame
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.rect(mapX, mapY, mapW, mapH, 'FD');

  // Grid Lines (A-H columns, 1-6 rows)
  const colW = mapW / grid.cols.length;
  const rowH = mapH / grid.rows.length;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);

  for (let i = 1; i < grid.cols.length; i++) {
    const gx = mapX + i * colW;
    doc.line(gx, mapY, gx, mapY + mapH);
  }
  for (let j = 1; j < grid.rows.length; j++) {
    const gy = mapY + j * rowH;
    doc.line(mapX, gy, mapX + mapW, gy);
  }

  // Column & Row headers
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  grid.cols.forEach((c, idx) => {
    doc.text(c, mapX + idx * colW + colW / 2, mapY - 1.8, { align: 'center' });
  });
  grid.rows.forEach((r, idx) => {
    doc.text(String(r), mapX - 3.5, mapY + idx * rowH + rowH / 2 + 1, { align: 'center' });
  });

  // North Arrow (top-right inside map box)
  const naX = mapX + mapW - 8;
  const naY = mapY + 11;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(naX, naY + 5, naX, naY - 4);
  doc.line(naX, naY - 4, naX - 2, naY - 1);
  doc.line(naX, naY - 4, naX + 2, naY - 1);
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('N', naX, naY - 5.5, { align: 'center' });

  // Draw geo-anchored freehand sketches/lines
  drawings.forEach((drw) => {
    if (!drw.points || drw.points.length < 2) return;
    const rgb = HEX_TO_RGB[drw.color] || [220, 38, 38];
    doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
    doc.setLineWidth(Math.max(0.5, (drw.strokeWeight || 4) * 0.16));
    for (let i = 1; i < drw.points.length; i++) {
      const p1 = grid.project(drw.points[i - 1].lat, drw.points[i - 1].lng);
      const p2 = grid.project(drw.points[i].lat, drw.points[i].lng);
      doc.line(mapX + p1.nx * mapW, mapY + p1.ny * mapH, mapX + p2.nx * mapW, mapY + p2.ny * mapH);
    }
  });

  // Plot Tactical Markers
  const plottedRows: { idx: number; gridRef: string; marker: TacticalMarker }[] = [];
  markers.forEach((m, index) => {
    const pos = grid.project(m.lat, m.lng);
    const px = mapX + pos.nx * mapW;
    const py = mapY + pos.ny * mapH;
    const rgb = getCategoryRgb(m.category, m.symbolType);
    const num = index + 1;
    plottedRows.push({ idx: num, gridRef: pos.gridRef, marker: m });

    // Symbol box (high-contrast DV 102 marker on white)
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    if (m.category === 'wasser' || m.symbolType === 'BR') {
      doc.circle(px, py, 3.2, 'FD');
    } else {
      doc.roundedRect(px - 3.6, py - 2.6, 7.2, 5.2, 0.8, 0.8, 'FD');
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(String(num), px, py + 1.1, { align: 'center' });

    // Crisp short label below marker
    const shortTag = sanitizePdfText(m.callSign || m.label).slice(0, 18);
    doc.setFillColor(255, 255, 255);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(6);
    const textW = Math.min(28, doc.getTextWidth(shortTag) + 2);
    doc.rect(px - textW / 2, py + 3.2, textW, 3.4, 'F');
    doc.text(shortTag, px, py + 5.7, { align: 'center' });
  });

  // Scale & GPS bounds strip below map
  const approxScaleMeters = Math.max(50, Math.round((grid.widthMeters * 0.2) / 50) * 50);
  const scaleBarMm = (approxScaleMeters / (grid.widthMeters || 1)) * mapW;
  const infoY = mapY + mapH + 5;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(mapX, infoY, mapX + Math.min(55, scaleBarMm), infoY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Maßstab ca. ${approxScaleMeters >= 1000 ? `${(approxScaleMeters / 1000).toFixed(1)} km` : `${approxScaleMeters} m`}`,
    mapX + Math.min(55, scaleBarMm) + 3,
    infoY + 1
  );
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `GPS-Ausschnitt: ${grid.minLat.toFixed(4)}–${grid.maxLat.toFixed(4)} N · ${grid.minLng.toFixed(4)}–${grid.maxLng.toFixed(4)} E · ${markers.length} Zeichen · ${drawings.length} Linien`,
    mapX + mapW,
    infoY + 1,
    { align: 'right' }
  );

  // Right-hand Legend / Magnetic Board Index
  const legX = mapX + mapW + 6;
  const legW = pageW - legX - 10;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.rect(legX, mapY, legW, mapH, 'FD');

  doc.setFillColor(30, 41, 59);
  doc.rect(legX, mapY, legW, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`ZEICHEN-INDEX (${markers.length})`, legX + 2.5, mapY + 4.8);

  let ly = mapY + 11.5;
  doc.setTextColor(15, 23, 42);
  if (plottedRows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Noch keine Taktischen Zeichen platziert.', legX + 3, ly);
    doc.text('Raster bereit für manuelle Einzeichnung.', legX + 3, ly + 5);
  } else {
    plottedRows.slice(0, 24).forEach((row) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(`#${row.idx} [${row.gridRef}] ${row.marker.symbolType}`, legX + 2.5, ly);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      const line2 = sanitizePdfText(
        `${row.marker.label}${row.marker.callSign ? ` (${row.marker.callSign})` : ''}`
      ).slice(0, 40);
      doc.text(line2, legX + 2.5, ly + 3.1);
      ly += 6.1;
    });
    if (plottedRows.length > 24) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.text(`+ ${plottedRows.length - 24} weitere auf Seite 2`, legX + 2.5, ly);
    }
  }

  drawFooter();

  // ===========================================================================
  // PAGE 2: FwDV 100 COMMAND SUMMARY, STRUCTURES, BOUND VEHICLES & ORDERS
  // ===========================================================================
  doc.addPage('a4', 'landscape');
  let pageCount = 2;
  drawHeader('ANALOG-RÜCKFALL · FwDV 100 FÜHRUNGSVORGANG, GLIEDERUNG (EA/BR/SK) & KRÄFTE', pageCount);

  let y = 25;
  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 16) {
      drawFooter();
      doc.addPage('a4', 'landscape');
      pageCount += 1;
      drawHeader('ANALOG-RÜCKFALL · FORTSETZUNG KRÄFTE, STRUKTUREN & BEFEHLSBUCH', pageCount);
      y = 25;
    }
  };

  // Section 1: Command Plan / Incident Header
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(148, 163, 184);
  doc.rect(10, y, pageW - 20, 26, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Einsatzkopf & Führungsorganisation (FwDV 100)', 13, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const stufeText = commandPlan ? `Stufe ${commandPlan.fuehrungsstufe}` : 'Standard';
  const elText = commandPlan?.einsatzleiter || incident?.commander || 'Nicht benannt';
  const locText = incident ? `${incident.location} (${incident.municipality})` : tenant.name;
  doc.text(`Führungsstufe: ${stufeText}   |   Einsatzleiter (EL): ${sanitizePdfText(elText)}`, 13, y + 11);
  doc.text(
    `Einsatzort: ${sanitizePdfText(locText)}${commandPlan?.fuehrungsassistent ? `   |   FüAss: ${sanitizePdfText(commandPlan.fuehrungsassistent)}` : ''}`,
    13,
    y + 16
  );

  const hazardList = (commandPlan?.lageGefahren || [])
    .map((k) => GEFAHREN_LABELS[k] || k)
    .join(', ');
  doc.text(
    `Gefahren (4A-1C-4E): ${hazardList || 'Keine markiert'}   |   Entschluss: ${sanitizePdfText(commandPlan?.entschlussZiel || '–').slice(0, 95)}`,
    13,
    y + 21.5
  );
  y += 32;

  // Section 2: Gliederung (EA, UA, BR, SK)
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `2. Einsatzgliederung: Abschnitte (EA/UA), Bereitstellungsräume (BR) & Schadenskonten (SK) (${commandStructures.length})`,
    10,
    y
  );
  y += 4.5;

  if (commandStructures.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Keine Abschnitte, Bereitstellungsräume oder Schadenskonten angelegt.', 10, y + 2);
    doc.setTextColor(15, 23, 42);
    y += 9;
  } else {
    // Table Header
    doc.setFillColor(30, 41, 59);
    doc.rect(10, y, pageW - 20, 6, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Kennung', 12, y + 4.2);
    doc.text('Bezeichnung / Ort', 34, y + 4.2);
    doc.text('Leitung / Funk', 110, y + 4.2);
    doc.text('Status / Stärke', 168, y + 4.2);
    doc.text('Zugeordnete Fahrzeuge / Reserve', 208, y + 4.2);
    y += 7;
    doc.setTextColor(15, 23, 42);

    commandStructures.forEach((st, idx) => {
      ensureSpace(7);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(10, y - 3.8, pageW - 20, 6.2, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(sanitizePdfText(st.code).slice(0, 14), 12, y);
      doc.setFont('helvetica', 'normal');
      doc.text(
        sanitizePdfText(`${st.name}${st.location ? ` · ${st.location}` : ''}`).slice(0, 44),
        34,
        y
      );
      doc.text(
        sanitizePdfText(`${st.leader || '–'}${st.radioChannel ? ` (${st.radioChannel})` : ''}`).slice(
          0,
          34
        ),
        110,
        y
      );
      doc.text(
        sanitizePdfText(`${st.status}${st.strength ? ` · ${st.strength}` : ''}`).slice(0, 22),
        168,
        y
      );
      doc.text(
        sanitizePdfText((st.assignedVehicles || []).join(', ') || '–').slice(0, 48),
        208,
        y
      );
      y += 6.2;
    });
    y += 4;
  }

  // Section 3: Gebundene Einsatzfahrzeuge (auf Lagekarte)
  const boundMap = buildBoundMarkersMap(vehicles, markers);
  const boundVehicles = vehicles.filter((v) => boundMap.has(v.id));

  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`3. Im Einsatz gebundene Fahrzeuge auf der Lagekarte (${boundVehicles.length})`, 10, y);
  y += 4.5;

  if (boundVehicles.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Derzeit sind keine Fahrzeuge auf der Lagekarte platziert.', 10, y + 2);
    doc.setTextColor(15, 23, 42);
    y += 9;
  } else {
    doc.setFillColor(30, 41, 59);
    doc.rect(10, y, pageW - 20, 6, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Funkrufname', 12, y + 4.2);
    doc.text('Fahrzeugtyp', 65, y + 4.2);
    doc.text('Raster', 122, y + 4.2);
    doc.text('Löschwasser / PA', 142, y + 4.2);
    doc.text('Hinweise / Position', 188, y + 4.2);
    y += 7;
    doc.setTextColor(15, 23, 42);

    boundVehicles.forEach((v, idx) => {
      ensureSpace(7);
      const marker = boundMap.get(v.id);
      const gridRef = marker ? grid.project(marker.lat, marker.lng).gridRef : '–';
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(10, y - 3.8, pageW - 20, 6.2, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(sanitizePdfText(v.callSign || getVehiclePrimaryTitle(v)).slice(0, 30), 12, y);
      doc.setFont('helvetica', 'normal');
      doc.text(sanitizePdfText(v.vehicleType).slice(0, 30), 65, y);
      doc.text(gridRef, 122, y);
      doc.text(
        `${v.waterLiters ? `${v.waterLiters.toLocaleString('de-DE')} L` : '–'} / ${v.paCount || 0} PA`,
        142,
        y
      );
      doc.text(
        sanitizePdfText(stripVehicleIdTag(marker?.notes || '') || v.equipment || '–').slice(0, 56),
        188,
        y
      );
      y += 6.2;
    });
    y += 4;
  }

  // Section 4: 5-Punkte-Befehlsbuch
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`4. Befehlsbuch nach FwDV 100 (${commandOrders.length})`, 10, y);
  y += 4.5;

  if (commandOrders.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Noch keine 5-Punkte-Befehle erteilt.', 10, y + 2);
    doc.setTextColor(15, 23, 42);
  } else {
    doc.setFillColor(30, 41, 59);
    doc.rect(10, y, pageW - 20, 6, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Zeit', 12, y + 4.2);
    doc.text('Einheit', 42, y + 4.2);
    doc.text('Auftrag / Mittel / Ziel / Weg', 88, y + 4.2);
    doc.text('Status & Rückmeldung', 222, y + 4.2);
    y += 7;
    doc.setTextColor(15, 23, 42);

    commandOrders.slice(0, 18).forEach((ord, idx) => {
      ensureSpace(7);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(10, y - 3.8, pageW - 20, 6.2, 'F');
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(sanitizePdfText(ord.issuedAt).slice(0, 16), 12, y);
      doc.setFont('helvetica', 'bold');
      doc.text(sanitizePdfText(ord.einheit).slice(0, 25), 42, y);
      doc.setFont('helvetica', 'normal');
      const details = [
        ord.auftrag,
        ord.mittel ? `Mittel: ${ord.mittel}` : '',
        ord.ziel ? `Ziel: ${ord.ziel}` : '',
        ord.weg ? `Weg: ${ord.weg}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      doc.text(sanitizePdfText(details).slice(0, 74), 88, y);
      doc.text(
        sanitizePdfText(`${ord.status}${ord.feedback ? ` – ${ord.feedback}` : ''}`).slice(0, 38),
        222,
        y
      );
      y += 6.2;
    });
  }

  drawFooter();

  const safeSlug = (incident?.incidentNumber || tenant.shortName)
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  const fileName = `Lagekarte_Analog_Rueckfall_${safeSlug}.pdf`;
  doc.save(fileName);
  return fileName;
}
