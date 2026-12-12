import {
  BamSearchResponse,
  BamSubstanceDetail,
  HazmatEntry,
} from '../types';
import { HAZMAT_ENTRIES, decodeAdrKemlerCode } from './hazmatDatabase';

export interface ResolvedHazmatSheet {
  source: 'bam_live_curated' | 'bam_live_derived' | 'offline_catalog';
  entry: HazmatEntry;
  bamDetail?: BamSubstanceDetail;
}

export async function searchBamDgg(
  query: string,
  mode: 'all' | 'dglist' = 'all',
  signal?: AbortSignal
): Promise<BamSearchResponse> {
  const params = new URLSearchParams({ q: query.trim(), mode });
  const res = await fetch(`/api/dgg/search?${params.toString()}`, { signal });
  const json = (await res.json()) as BamSearchResponse & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `BAM DGG-Info Fehler (${res.status})`);
  }
  return json;
}

export async function fetchBamSubstanceDetail(
  dggId: string,
  signal?: AbortSignal
): Promise<BamSubstanceDetail> {
  const res = await fetch(`/api/dgg/substance/${encodeURIComponent(dggId)}`, { signal });
  const json = (await res.json()) as BamSubstanceDetail & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `BAM Stoffdetails Fehler (${res.status})`);
  }
  return json;
}

export function getBamDirectSearchUrl(query: string): string {
  const cleaned = query.trim().replace(/^UN\s*(\d{4})$/i, '$1');
  if (!cleaned) return 'https://www.dgg.bam.de/dgginfo/';
  return `https://www.dgg.bam.de/dgginfo/search/query?value=${encodeURIComponent(
    cleaned
  )}&partialWord=true&results=all&lang=de`;
}

function inferStateFromBam(detail: BamSubstanceDetail): HazmatEntry['state'] {
  const cls = detail.adrClass.trim();
  const txt = `${detail.name} ${detail.classificationDescription}`.toLowerCase();
  if (cls.startsWith('2')) {
    return txt.includes('verflüssigt') || txt.includes('tiefgekühlt')
      ? 'Verflüssigtes Gas'
      : 'Gas';
  }
  if (txt.includes('batterie') || txt.includes('gegenstand') || txt.includes('fahrzeug')) {
    return 'Batterie / Artikel';
  }
  if (cls.startsWith('3') || txt.includes('flüssig') || txt.includes('lösung')) {
    return 'Flüssig';
  }
  if (cls.startsWith('4') || txt.includes('fest')) {
    return 'Fest';
  }
  return 'Flüssig';
}

function deriveTacticalEntryFromBam(detail: BamSubstanceDetail): HazmatEntry {
  const cls = detail.adrClass.trim();
  const major = cls.charAt(0);
  const kemler = detail.adrCode.trim().toUpperCase();
  const decoded = kemler ? decodeAdrKemlerCode(kemler) : null;
  const waterProhibited =
    Boolean(decoded?.waterProhibited) || cls === '4.3' || detail.classificationCode.startsWith('W');
  const isToxic =
    major === '6' ||
    cls === '2.3' ||
    kemler.includes('6') ||
    detail.dangerLabels.some((l) => l.startsWith('6'));
  const isCorrosive =
    major === '8' ||
    kemler.includes('8') ||
    detail.dangerLabels.some((l) => l.startsWith('8'));
  const isFlammable =
    major === '3' ||
    cls === '2.1' ||
    major === '4' ||
    kemler.includes('3') ||
    detail.dangerLabels.some((l) => l.startsWith('2.1') || l.startsWith('3') || l.startsWith('4'));
  const isOxidizing =
    major === '5' ||
    kemler.includes('5') ||
    detail.dangerLabels.some((l) => l.startsWith('5'));
  const isEnvHazard = detail.environmentallyHazardous === 'ja';
  const isElevatedTemp = kemler === '99' || detail.classificationCode.startsWith('M9') || detail.classificationCode.startsWith('M10');

  let waterReaction: HazmatEntry['waterReaction'] = 'Keine gefährliche Reaktion';
  if (waterProhibited) {
    waterReaction = 'Reagiert gefährlich mit Wasser (X)';
  } else if (major === '3' || isElevatedTemp) {
    waterReaction = 'Vorsicht mit Wasser / Schaum bevorzugen';
  } else if (isCorrosive || major === '6') {
    waterReaction = 'Wasserlöslich';
  }

  let isolationRadiusM = 'Mind. 50 m (GAMS-Standard, Windrichtung beachten)';
  if (major === '1') {
    isolationRadiusM = 'Mind. 300–500 m (Explosions- und Splittergefahr – sofort Deckung suchen!)';
  } else if (cls === '2.3' || (major === '2' && isToxic)) {
    isolationRadiusM = 'Mind. 100–300 m (mit dem Wind noch weiter – Giftgaswolke!)';
  } else if (major === '2') {
    isolationRadiusM = 'Mind. 100 m (bei Behälterbrand / BLEVE-Gefahr mind. 300 m)';
  } else if (major === '7') {
    isolationRadiusM = 'Mind. 50–100 m (A-Einsatz: Abstand halten, Strahlenmesszug anfordern)';
  } else if (detail.packingGroup === 'I' || isToxic || waterProhibited) {
    isolationRadiusM = 'Mind. 50–100 m (hohe Gefährdung / Verpackungsgruppe I)';
  } else if (major === '3' || major === '5' || major === '8') {
    isolationRadiusM = 'Mind. 50 m (bei Großleckage oder Brand auf 100 m erweitern)';
  }

  let ppe =
    'Vollständige Feuerschutzkleidung und umluftunabhängiger Atemschutz (PA) im Gefahrenbereich.';
  if (isToxic || isCorrosive) {
    ppe =
      'Umluftunabhängiger Atemschutz (PA) + Chemikalienschutzanzug (CSA Form 3) bzw. geeigneter Spritz-/Säureschutz bei Produktkontakt.';
  } else if (major === '2' && detail.name.toLowerCase().includes('tiefgekühlt')) {
    ppe =
      'Feuerschutzkleidung mit Kälteschutzhandschuhen, Gesichtsschutz und umluftunabhängigem Atemschutz (PA).';
  } else if (major === '7') {
    ppe =
      'Kontaminationsschutzkleidung + PA, Dosimeter mitführen, Aufenthaltszeit strikt minimieren.';
  } else if (isFlammable) {
    ppe =
      'Vollständige Feuerschutzkleidung (Flammschutz), umluftunabhängiger Atemschutz (PA), Ex-Warngerät mitführen.';
  }

  const hazards: string[] = [];
  if (detail.adrClassDescription) {
    hazards.push(`ADR-Klasse ${detail.adrClass}: ${detail.adrClassDescription}.`);
  }
  if (detail.classificationDescription) {
    hazards.push(
      `Klassifizierung (${detail.classificationCode || 'ADR'}): ${detail.classificationDescription}.`
    );
  }
  if (decoded) {
    hazards.push(`Gefahrnummer ${decoded.raw}: ${decoded.summary}.`);
  }
  if (waterProhibited) {
    hazards.push(
      'KRITISCH: Stoff reagiert gefährlich mit Wasser – mögliche Bildung entzündbarer/giftiger Gase oder heftige Hitzeentwicklung!'
    );
  }
  if (isEnvHazard) {
    hazards.push(
      'Umweltgefährdend (Kennzeichen Fisch/Baum): Hohe Gefährdung für Gewässer, Grundwasser und Kanalisation.'
    );
  }
  if (isElevatedTemp) {
    hazards.push(
      'Erwärmter Stoff: Schwere Verbrennungsgefahr und heftiges Überkochen bei Wasserkontakt.'
    );
  }
  if (detail.packingGroupDescription) {
    hazards.push(`Verpackungsgruppe ${detail.packingGroup}: ${detail.packingGroupDescription}.`);
  }
  if (hazards.length === 0) {
    hazards.push(
      'Gefahrgut nach ADR – genaue stoffspezifische Eigenschaften in der BAM-Detailinfo prüfen und GAMS-Regel strikt einhalten.'
    );
  }

  const firefightingMeasures: string[] = [];
  if (waterProhibited) {
    firefightingMeasures.push(
      'KEIN WASSER UND KEINEN SCHAUM einsetzen! Nur Trockenlöschmittel (Metallbrandpulver Klasse D, trockener Sand oder CO₂ nach Fachberater-Freigabe).'
    );
    firefightingMeasures.push(
      'Benachbarte Objekte aus sicherer Deckung schützen, ohne dass Löschwasser in das Produkt läuft.'
    );
  } else if (major === '1') {
    firefightingMeasures.push(
      'Bei Brand der Ladung KEINE Löschversuche im Nahbereich – sofortigen Rückzug einleiten und weiträumig räumen!'
    );
  } else if (major === '2') {
    firefightingMeasures.push(
      'Ausströmendes brennendes Gas nur löschen, wenn die Gaszufuhr anschließend sicher abgesperrt werden kann (sonst Explosionsgefahr durch unverbrannte Gaswolke).'
    );
    firefightingMeasures.push(
      'Druckgasbehälter und Tanks aus geschützter Deckung mit massiven Wassermengen (Sprühstrahl/Werfer) kühlen.'
    );
  } else if (isFlammable) {
    firefightingMeasures.push(
      'Löschmittel: Schaum (alkoholbeständig bei polaren Lösemitteln), Pulver oder CO₂; Wasser primär als Sprühstrahl zur Behälterkühlung.'
    );
    firefightingMeasures.push(
      'Zündquellen ausschließen, Rückzündungsgefahr durch Dämpfe beachten und Ex-Messungen durchführen.'
    );
  } else if (isOxidizing) {
    firefightingMeasures.push(
      'Stoff wirkt stark brandfördernd (erhöht Abbrandgeschwindigkeit drastisch). Mit großen Wassermengen aus Deckung kühlen und löschen (sofern kein X-Code).'
    );
    firefightingMeasures.push(
      'Kontakt mit brennbaren Materialien (Holz, Öl, Kraftstoff) strikt verhindern.'
    );
  } else {
    firefightingMeasures.push(
      'Löschmittel auf Umgebungsbrand abstimmen (Sprühstrahl, Schaum, Pulver oder CO₂); unter PA aus windabgewandter Richtung vorgehen.'
    );
    firefightingMeasures.push(
      'Kontaminiertes Löschwasser unbedingt zurückhalten – nicht unkontrolliert in Kanalisation oder Gewässer laufen lassen.'
    );
  }

  const spillMeasures: string[] = [
    'Gefahrenbereich mit dem Wind absperren, Unbeteiligte fernhalten und frühzeitig Gefahrgutzug / Fachberater Chemie anfordern.',
    'Kanaleinläufe, Gullys, Gräben und Oberflächengewässer sofort mit Dichtkissen, Kanalabdeckungen oder Erdwällen sichern.',
  ];
  if (waterProhibited) {
    spillMeasures.push(
      'Stoff unbedingt trocken halten (gegen Regen/Löschwasser abdecken) und nur mit trockenem Bindemittel / Sand eindämmen.'
    );
  } else if (major === '2') {
    spillMeasures.push(
      'Dampf-/Gasausbreitung mit Messgeräten verfolgen; ggf. wasserlösliche Gase nach Fachberater-Vorgabe mit Sprühstrahl niederschlagen.'
    );
  } else {
    spillMeasures.push(
      'Auslaufendes Produkt mit geeignetem Chemikalien-/Ölbindemittel eindämmen und in beständigen Auffangbehältern sichern.'
    );
  }
  if (isEnvHazard) {
    spillMeasures.push(
      'Sofortige Meldung an Untere Wasser-/Umweltbehörde (Landkreis Rostock) bei drohendem Eintrag in Boden oder Gewässer.'
    );
  }

  const firstAid: string[] = [
    'Betroffene unter Eigenschutz (PA/Schutzkleidung) sofort aus dem Gefahrenbereich an die frische Luft retten und Rettungsdienst/Notarzt nachfordern.',
    'Kontaminierte Kleidung vorsichtig entfernen und getrennt sichern (Kontaminationsverschleppung in RTW/Klinik verhindern).',
  ];
  if (waterProhibited) {
    firstAid.push(
      'WICHTIG bei wasserreaktiven Stoffen: Anhaftendes Pulver/Produkt zuerst trocken abbürsten oder abtupfen, bevor mit sehr viel Wasser gespült wird!'
    );
  } else {
    firstAid.push(
      'Bei Haut- oder Augenkontakt sofort mind. 15 Minuten intensiv mit reichlich klarem Wasser spülen; kein Erbrechen herbeiführen.'
    );
  }
  firstAid.push(
    `Dem Rettungsdienst UN-Nummer (${detail.unNumber || 'k. A.'}), Stoffnamen (${detail.name}) und ggf. CAS-Nummer (${detail.casNumber || 'k. A.'}) mitteilen.`
  );

  let decontamination = 'Dekon-Stufe I (Einsatzstellenhygiene / Grobreinigung).';
  if (isToxic || isCorrosive || major === '7') {
    decontamination =
      'Dekon-Stufe II / III (Not-Dekon sofort einrichten, Dekon-Platz P für CSA-Trupps und kontaminierte Verletzte).';
  } else if (major === '2') {
    decontamination = 'Bei Gasen meist Auslüften im Freien; bei flüssiger/ätzender/giftiger Phase Dekon-Stufe II.';
  }

  return {
    unNumber: detail.unNumber || '----',
    adrCode: kemler || '--',
    adrClass: detail.adrClass || '-',
    classificationCode: detail.classificationCode || '-',
    packingGroup: detail.packingGroup || '-',
    name: detail.name,
    aliases: detail.casNumber ? [`CAS ${detail.casNumber}`] : [],
    dangerLabels: detail.dangerLabels.length > 0 ? detail.dangerLabels : [detail.adrClass || 'ADR'],
    state: inferStateFromBam(detail),
    waterReaction,
    isolationRadiusM,
    ppe,
    hazards,
    firefightingMeasures,
    spillMeasures,
    firstAid,
    decontamination,
    eriReference: `BAM DGG-Info (${detail.regulation}${detail.bamNumber ? ` · BAM-Nr. ${detail.bamNumber}` : ''})`,
  };
}

/**
 * Combines live official BAM DGG-Info data with curated firefighter tactical measures
 * (if available for that UN number), or dynamically derives full defensive measures from BAM ADR metadata.
 */
export function resolveBamSubstanceToSheet(detail: BamSubstanceDetail): ResolvedHazmatSheet {
  const curated = HAZMAT_ENTRIES.find((e) => e.unNumber === detail.unNumber);
  if (curated) {
    const merged: HazmatEntry = {
      ...curated,
      name: detail.name || curated.name,
      adrCode: detail.adrCode || curated.adrCode,
      adrClass: detail.adrClass || curated.adrClass,
      classificationCode: detail.classificationCode || curated.classificationCode,
      packingGroup: detail.packingGroup || curated.packingGroup,
      dangerLabels: detail.dangerLabels.length > 0 ? detail.dangerLabels : curated.dangerLabels,
      aliases: Array.from(
        new Set([
          ...curated.aliases,
          ...(detail.casNumber ? [`CAS ${detail.casNumber}`] : []),
        ])
      ),
    };
    return {
      source: 'bam_live_curated',
      entry: merged,
      bamDetail: detail,
    };
  }

  return {
    source: 'bam_live_derived',
    entry: deriveTacticalEntryFromBam(detail),
    bamDetail: detail,
  };
}
