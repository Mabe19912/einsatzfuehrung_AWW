import { getBrigadeById } from '../data/warnowWest';
import { TacticalMarker, Vehicle } from '../types';
import { isSafeVehicleImageUrl } from './vehicleImage';

const VEHICLE_TAG_REGEX = /\[#v:([a-zA-Z0-9_-]+)\]/;

export function encodeVehicleIdTag(vehicleId: string): string {
  return `[#v:${vehicleId}]`;
}

export function extractVehicleIdTag(text?: string): string | null {
  if (!text) return null;
  const match = text.match(VEHICLE_TAG_REGEX);
  return match ? match[1] : null;
}

export function stripVehicleIdTag(text?: string): string {
  if (!text) return '';
  return text.replace(/\s*\[#v:[a-zA-Z0-9_-]+\]\s*/g, ' ').trim();
}

/**
 * Normalizes BOS radio call signs so formats like "Flo. 098/01/42/01",
 * "Florian Rostock 098/01/42/01", and "098-01-42-01" match reliably.
 */
export function normalizeCallSign(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^florian\s+rostock\s*/i, '')
    .replace(/^florian\s*/i, '')
    .replace(/^flo\.?:?\s*/i, '')
    .replace(/[^a-z0-9]/g, '');
  return cleaned.length >= 4 ? cleaned : '';
}

export function getVehicleDepartmentLabel(v: Vehicle): string {
  if (v.fireDepartment && v.fireDepartment.trim()) {
    return v.fireDepartment.trim();
  }
  return getBrigadeById(v.brigadeId).name;
}

export function getVehicleAmtLabel(v: Vehicle): string {
  if (v.amtName && v.amtName.trim()) {
    return v.amtName.trim();
  }
  return 'Amt Warnow-West';
}

export function getVehiclePrimaryTitle(v: Vehicle): string {
  const dept = getVehicleDepartmentLabel(v);
  if (v.callSign && v.callSign.trim()) {
    return `${v.vehicleType} · ${v.callSign}`;
  }
  return `${v.vehicleType} · ${dept}`;
}

export function getVehicleIncidentToken(v: Vehicle): string {
  if (v.callSign && v.callSign.trim()) {
    return v.callSign.trim();
  }
  return `${v.vehicleType} (${getVehicleDepartmentLabel(v)})`.slice(0, 80);
}

/**
 * Merges the bundled Landkreis Rostock catalog with Firestore overrides and custom user vehicles.
 * - Any Firestore document whose ID matches a catalog vehicle overrides that entry (persisted edit).
 * - If a catalog override has `deleted === true`, the vehicle is hidden from active lists.
 * - Custom vehicles created by users are appended cleanly.
 */
export function mergeCatalogWithFirestoreVehicles(
  catalog: Vehicle[],
  firestoreVehicles: Vehicle[]
): Vehicle[] {
  const remoteById = new Map<string, Vehicle>();
  for (const rv of firestoreVehicles) {
    remoteById.set(rv.id, rv);
  }

  const result: Vehicle[] = [];
  const consumedIds = new Set<string>();

  for (const base of catalog) {
    const override = remoteById.get(base.id);
    if (override) {
      consumedIds.add(base.id);
      if (override.deleted) continue;
      result.push({
        ...base,
        ...override,
        tenantId: override.tenantId || base.tenantId,
        amtName: override.amtName || base.amtName,
        municipality: override.municipality || base.municipality,
        fireDepartment: override.fireDepartment || base.fireDepartment,
        buildYear: override.buildYear !== undefined ? override.buildYear : base.buildYear,
        paCount: override.paCount !== undefined ? override.paCount : base.paCount,
        imageUrl: override.imageUrl !== undefined ? override.imageUrl : base.imageUrl,
        isCatalog: true,
      });
    } else {
      result.push(base);
    }
  }

  // Append custom user-created vehicles (not in catalog)
  for (const rv of firestoreVehicles) {
    if (consumedIds.has(rv.id)) continue;
    if (rv.deleted) continue;
    result.push({
      ...rv,
      tenantId: rv.tenantId || 'amt-warnow-west',
      amtName: rv.amtName || 'Amt Warnow-West',
      fireDepartment: rv.fireDepartment || getBrigadeById(rv.brigadeId).name,
      isCatalog: false,
    });
  }

  return result;
}

/**
 * Builds an O(1) lookup map from vehicle.id -> bound TacticalMarker on the Lagekarte.
 * A vehicle is considered "Im Einsatz gebunden" whenever a TacticalMarker on the Lagekarte
 * references it via explicit [#v:<id>] tag, matching BOS callSign, or matching exact label.
 */
export function buildBoundMarkersMap(
  vehicles: Vehicle[],
  markers: TacticalMarker[]
): Map<string, TacticalMarker> {
  const boundMap = new Map<string, TacticalMarker>();
  if (markers.length === 0 || vehicles.length === 0) return boundMap;

  const byTagId = new Map<string, TacticalMarker>();
  const byNormCallSign = new Map<string, TacticalMarker>();
  const byLowerLabel = new Map<string, TacticalMarker>();

  for (const m of markers) {
    const tagId = extractVehicleIdTag(m.notes);
    if (tagId && !byTagId.has(tagId)) {
      byTagId.set(tagId, m);
    }
    const normCs = normalizeCallSign(m.callSign);
    if (normCs && !byNormCallSign.has(normCs)) {
      byNormCallSign.set(normCs, m);
    }
    const lbl = (m.label || '').trim().toLowerCase();
    if (lbl && !byLowerLabel.has(lbl)) {
      byLowerLabel.set(lbl, m);
    }
  }

  for (const v of vehicles) {
    // 1. Direct vehicle ID binding (100% exact, works even when callSign is blank or duplicated)
    const direct = byTagId.get(v.id);
    if (direct) {
      boundMap.set(v.id, direct);
      continue;
    }

    // 2. Normalized BOS radio callSign binding (only when callSign is non-empty and marker isn't tagged to another specific vehicle)
    const vNorm = normalizeCallSign(v.callSign);
    if (vNorm) {
      const csMatch = byNormCallSign.get(vNorm);
      if (csMatch) {
        const taggedOther = extractVehicleIdTag(csMatch.notes);
        if (!taggedOther || taggedOther === v.id) {
          boundMap.set(v.id, csMatch);
          continue;
        }
      }
    }

    // 3. Exact label fallback for trailers / vehicles without callSign
    const primaryLabel = getVehiclePrimaryTitle(v).trim().toLowerCase();
    const lblMatch = byLowerLabel.get(primaryLabel);
    if (lblMatch) {
      const taggedOther = extractVehicleIdTag(lblMatch.notes);
      if (!taggedOther || taggedOther === v.id) {
        boundMap.set(v.id, lblMatch);
      }
    }
  }

  return boundMap;
}

/**
 * Builds an O(1) lookup map from marker.id -> matching Vehicle so the Lagekarte
 * can dynamically display custom vehicle graphics (and immediately reflect updates).
 * When multiple entries share a BOS callSign (e.g. FüGr shared MTWs), prefers one with an imageUrl.
 */
export function buildMarkerVehicleMap(
  markers: TacticalMarker[],
  vehicles: Vehicle[]
): Map<string, Vehicle> {
  const map = new Map<string, Vehicle>();
  if (markers.length === 0 || vehicles.length === 0) return map;

  const byId = new Map<string, Vehicle>();
  const byNormCallSign = new Map<string, Vehicle>();
  const byLowerLabel = new Map<string, Vehicle>();
  const byBrigadeAndType = new Map<string, Vehicle>();

  for (const v of vehicles) {
    byId.set(v.id, v);
    const hasValidImg = isSafeVehicleImageUrl(v.imageUrl);

    const vNorm = normalizeCallSign(v.callSign);
    if (vNorm) {
      const existing = byNormCallSign.get(vNorm);
      if (!existing || (!isSafeVehicleImageUrl(existing.imageUrl) && hasValidImg)) {
        byNormCallSign.set(vNorm, v);
      }
    }

    const primaryLabel = getVehiclePrimaryTitle(v).trim().toLowerCase();
    if (primaryLabel) {
      const existing = byLowerLabel.get(primaryLabel);
      if (!existing || (!isSafeVehicleImageUrl(existing.imageUrl) && hasValidImg)) {
        byLowerLabel.set(primaryLabel, v);
      }
    }

    const bTypeKey = `${v.brigadeId}::${v.vehicleType.trim().toLowerCase()}`;
    const existingBType = byBrigadeAndType.get(bTypeKey);
    if (!existingBType || (!isSafeVehicleImageUrl(existingBType.imageUrl) && hasValidImg)) {
      byBrigadeAndType.set(bTypeKey, v);
    }
  }

  for (const m of markers) {
    // 1. Direct [#v:<id>] tag match
    const tagId = extractVehicleIdTag(m.notes);
    if (tagId) {
      const direct = byId.get(tagId);
      if (direct) {
        if (!isSafeVehicleImageUrl(direct.imageUrl)) {
          const vNorm = normalizeCallSign(direct.callSign);
          const siblingWithImg = vNorm ? byNormCallSign.get(vNorm) : undefined;
          map.set(
            m.id,
            siblingWithImg && isSafeVehicleImageUrl(siblingWithImg.imageUrl)
              ? siblingWithImg
              : direct
          );
        } else {
          map.set(m.id, direct);
        }
        continue;
      }
    }

    // 2. Normalized BOS radio callSign match
    const mNorm = normalizeCallSign(m.callSign);
    if (mNorm) {
      const csMatch = byNormCallSign.get(mNorm);
      if (csMatch) {
        map.set(m.id, csMatch);
        continue;
      }
    }

    // 3. CallSign embedded inside marker label (e.g. if user typed callSign into label)
    const labelNorm = normalizeCallSign(m.label);
    if (labelNorm) {
      const lblCsMatch = byNormCallSign.get(labelNorm);
      if (lblCsMatch) {
        map.set(m.id, lblCsMatch);
        continue;
      }
    }

    // 4. Exact primary label match
    const lbl = (m.label || '').trim().toLowerCase();
    if (lbl) {
      const lblMatch = byLowerLabel.get(lbl);
      if (lblMatch) {
        map.set(m.id, lblMatch);
        continue;
      }
    }

    // 5. Fallback for unit markers matching brigadeId + vehicleType that have a custom graphic
    if (m.category === 'einheiten' && lbl) {
      const bTypeMatch = byBrigadeAndType.get(`${m.brigadeId}::${lbl}`);
      if (bTypeMatch && isSafeVehicleImageUrl(bTypeMatch.imageUrl)) {
        map.set(m.id, bTypeMatch);
      }
    }
  }

  return map;
}
