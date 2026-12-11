import React from 'react';
import { TacticalCategory } from '../types';

export interface TacticalSymbolDefinition {
  type: string;
  shortCode: string;
  label: string;
  category: TacticalCategory;
  defaultLabel: string;
  description: string;
  rotatable?: boolean;
}

export const TACTICAL_CATEGORY_LABELS: Record<TacticalCategory, string> = {
  fuehrung: 'Führung & Räume',
  einheiten: 'Fahrzeuge & Fachdienste',
  gefahren: 'Schaden & Gefahren',
  wasser: 'Wasserversorgung',
  verkehr: 'Verkehr & A20 / B103',
};

export const TACTICAL_SYMBOLS: TacticalSymbolDefinition[] = [
  // Führung & Organisation (gelb / schwarz nach DV 102)
  {
    type: 'EL',
    shortCode: 'EL',
    label: 'Einsatzleitung (EL)',
    category: 'fuehrung',
    defaultLabel: 'Einsatzleitung',
    description: 'Führungsstelle der Gesamteinsatzleitung (Gelb/Schwarz)',
  },
  {
    type: 'EAL',
    shortCode: 'EAL',
    label: 'Abschnittsleitung (EAL)',
    category: 'fuehrung',
    defaultLabel: 'Einsatzabschnitt 1',
    description: 'Einsatzabschnittsleitung für Teilabschnitte',
  },
  {
    type: 'BR',
    shortCode: 'BR',
    label: 'Bereitstellungsraum',
    category: 'fuehrung',
    defaultLabel: 'Bereitstellungsraum',
    description: 'Sammelraum für nachrückende Einheiten aus dem Amtsverbund',
  },
  {
    type: 'VA',
    shortCode: 'VA',
    label: 'Verletztenablage',
    category: 'fuehrung',
    defaultLabel: 'Verletztenablage',
    description: 'Erstversorgung & Übergabe an den Rettungsdienst',
  },
  {
    type: 'AS',
    shortCode: 'AS',
    label: 'Atemschutzsammelplatz',
    category: 'fuehrung',
    defaultLabel: 'Atemschutzsammelplatz',
    description: 'Sammel- und Überwachungspunkt für PA-Trupps',
  },

  // Einheiten, Fahrzeuge, RD, KatS & weitere Einsatzpartner
  {
    type: 'HLF',
    shortCode: 'HLF',
    label: 'Löschfahrzeug (HLF/LF/TSF)',
    category: 'einheiten',
    defaultLabel: 'HLF / LF',
    description: 'Hilfeleistungs- oder Löschgruppenfahrzeug nach DV 102',
  },
  {
    type: 'TLF',
    shortCode: 'TLF',
    label: 'Tanklöschfahrzeug (TLF)',
    category: 'einheiten',
    defaultLabel: 'TLF 4000 / 3000',
    description: 'Wasserführendes Großtankfahrzeug (z. B. A20 Pendelverkehr)',
  },
  {
    type: 'DLK',
    shortCode: 'DLK',
    label: 'Drehleiter (DLK / HAB)',
    category: 'einheiten',
    defaultLabel: 'DLK 23/12',
    description: 'Hubrettungsfahrzeug / Menschenrettung aus Höhen',
  },
  {
    type: 'ELW',
    shortCode: 'ELW',
    label: 'Einsatzleitwagen (ELW / KdoW)',
    category: 'einheiten',
    defaultLabel: 'ELW 1',
    description: 'Führungsfahrzeug mit Funk- und Lagekartenausstattung',
  },
  {
    type: 'RW',
    shortCode: 'RW',
    label: 'Rüst- / Gerätewagen (RW/GW)',
    category: 'einheiten',
    defaultLabel: 'RW / THL',
    description: 'Schwere Technische Hilfeleistung, GW-L, GW-G (A20 / B103)',
  },
  {
    type: 'RTW',
    shortCode: 'RTW',
    label: 'Rettungswagen (RTW / KTW)',
    category: 'einheiten',
    defaultLabel: 'RTW',
    description: 'Notfallrettung / Krankentransport vor Ort',
  },
  {
    type: 'NEF',
    shortCode: 'NEF',
    label: 'Notarzt (NEF / LNA / OrgL)',
    category: 'einheiten',
    defaultLabel: 'NEF / Notarzt',
    description: 'Notarzteinsatzfahrzeug oder Rettungsdienst-Führung',
  },
  {
    type: 'RTH',
    shortCode: 'RTH',
    label: 'Rettungshubschrauber (RTH)',
    category: 'einheiten',
    defaultLabel: 'RTH / Landeplatz',
    description: 'Luftrettung / Hubschrauberlandeplatz absichern',
  },
  {
    type: 'KATS',
    shortCode: 'KatS',
    label: 'Katastrophenschutz (San/Bt/ABC)',
    category: 'einheiten',
    defaultLabel: 'KatS-Einheit',
    description: 'GW-San, Betreuungszug, Dekon-P oder ABC-Erkunder',
  },
  {
    type: 'THW',
    shortCode: 'THW',
    label: 'THW (GKW / Fachgruppe)',
    category: 'einheiten',
    defaultLabel: 'THW',
    description: 'Technisches Hilfswerk: Bergung, Beleuchtung, Baufachberater',
  },
  {
    type: 'DLRG',
    shortCode: 'DLRG',
    label: 'DLRG / Wasserrettung / Boot',
    category: 'einheiten',
    defaultLabel: 'Wasserrettung',
    description: 'Wasserrettung Warnow / Küstenbereich Elmenhorst',
  },
  {
    type: 'POL',
    shortCode: 'POL',
    label: 'Polizei / Autobahnpolizei',
    category: 'einheiten',
    defaultLabel: 'Polizei',
    description: 'Absicherung, Verkehrsleitung, Kripo und Unfallaufnahme',
  },
  {
    type: 'BESTATTER',
    shortCode: 'BEST',
    label: 'Bestatter / Bestattungsdienst',
    category: 'einheiten',
    defaultLabel: 'Bestattungsdienst',
    description: 'Bestattungsunternehmen nach Freigabe durch Polizei/Arzt',
  },
  {
    type: 'PSNV',
    shortCode: 'PSNV',
    label: 'Notfallseelsorge / PSNV',
    category: 'einheiten',
    defaultLabel: 'Notfallseelsorge',
    description: 'Psychosoziale Notfallversorgung für Betroffene & Kräfte',
  },
  {
    type: 'BERGUNG',
    shortCode: 'BERG',
    label: 'Abschlepp- / Bergungsdienst',
    category: 'einheiten',
    defaultLabel: 'Bergungsdienst',
    description: 'PKW-/LKW-Bergungskran, Abschleppdienst, Ölspurreinigung',
  },
  {
    type: 'VERSORGER',
    shortCode: 'VERS',
    label: 'Energie- / Gas- / Wasserversorger',
    category: 'einheiten',
    defaultLabel: 'Versorger / Notdienst',
    description: 'E.DIS Strom, Gasnotdienst, Wasserverband, DB Notfallmanager',
  },

  // Schadensereignisse & Gefahren (Rot / Orange nach DV 102)
  {
    type: 'BRAND',
    shortCode: 'B',
    label: 'Brandstelle / Feuer',
    category: 'gefahren',
    defaultLabel: 'Brandstelle',
    description: 'Aktiver Brandherd oder Gebäude-/Vegetationsbrand',
  },
  {
    type: 'THL',
    shortCode: 'VU',
    label: 'Verkehrsunfall / THL',
    category: 'gefahren',
    defaultLabel: 'Verkehrsunfall',
    description: 'Schadensstelle Verkehrsunfall oder Technische Hilfeleistung',
  },
  {
    type: 'ABC',
    shortCode: 'ABC',
    label: 'Gefahrgut / ABC-Gefahr',
    category: 'gefahren',
    defaultLabel: 'Gefahrgut-Bereich',
    description: 'Ausgetretene Gefahrstoffe / Kontaminationsgefahr',
  },
  {
    type: 'EX',
    shortCode: 'EX',
    label: 'Explosionsgefahr',
    category: 'gefahren',
    defaultLabel: 'Explosionsgefahr',
    description: 'Akute Explosions- oder Druckbehältergefahr',
  },
  {
    type: 'WIND',
    shortCode: 'W',
    label: 'Windrichtung (drehbar)',
    category: 'gefahren',
    defaultLabel: 'Windrichtung',
    description: 'Rauch- und Schadstoffausbreitung (Winkel einstellbar)',
    rotatable: true,
  },

  // Wasserversorgung (Blau nach DV 102)
  {
    type: 'UH',
    shortCode: 'UH',
    label: 'Unterflurhydrant',
    category: 'wasser',
    defaultLabel: 'Unterflurhydrant',
    description: 'Wasserentnahme aus öffentlichem Leitungsnetz (Unterflur)',
  },
  {
    type: 'UEH',
    shortCode: 'ÜH',
    label: 'Überflurhydrant',
    category: 'wasser',
    defaultLabel: 'Überflurhydrant',
    description: 'Überflurhydrant / Gewerbegebiet / Ostsee-Park',
  },
  {
    type: 'OW',
    shortCode: 'OW',
    label: 'Offenes Gewässer (Warnow)',
    category: 'wasser',
    defaultLabel: 'Entnahmestelle Warnow',
    description: 'Saugstelle an Warnow, Bach oder offenem Gewässer',
  },
  {
    type: 'LWT',
    shortCode: 'LWT',
    label: 'Löschwasserteich / Zisterne',
    category: 'wasser',
    defaultLabel: 'Löschwasserteich',
    description: 'Unabhängige Löschwasserreserve für Außenbereiche',
  },

  // Verkehr & Autobahn A20 / B103
  {
    type: 'SPERRUNG',
    shortCode: 'SP',
    label: 'Straßensperrung (A20/B103)',
    category: 'verkehr',
    defaultLabel: 'Vollsperrung',
    description: 'Verkehrssperrung oder Absicherung auf Autobahn/Bundesstraße',
  },
  {
    type: 'STRASSE',
    shortCode: 'AM',
    label: 'Autobahn- / Straßenmeisterei',
    category: 'verkehr',
    defaultLabel: 'Autobahnmeisterei',
    description: 'Vorwarner, Fahrbahnsicherung, Umleitung & Bauhof',
  },
  {
    type: 'ANFAHRT',
    shortCode: 'ANF',
    label: 'Anfahrtsrichtung / Rettungsgasse',
    category: 'verkehr',
    defaultLabel: 'Zufahrt Einsatzkräfte',
    description: 'Vorgegebene Anfahrtsachse (drehbar)',
    rotatable: true,
  },
];

export function getTacticalSymbol(type: string): TacticalSymbolDefinition {
  return TACTICAL_SYMBOLS.find((s) => s.type === type) || TACTICAL_SYMBOLS[0];
}

export function mapVehicleTypeToTacticalSymbol(vehicleType: string): string {
  const upper = vehicleType.toUpperCase();
  if (
    upper.includes('ELW-RD') ||
    upper.includes('ORGL') ||
    upper.includes('LNA') ||
    upper.includes('NEF') ||
    upper.includes('NAW')
  )
    return 'NEF';
  if (upper.includes('RTH') || upper.includes('ITH') || upper.includes('HUBSCHRAUBER')) return 'RTH';
  if (upper.includes('RTW') || upper.includes('KTW') || upper.includes('ITW')) return 'RTW';
  if (upper.includes('THW')) return 'THW';
  if (upper.includes('DLRG') || upper.includes('WASSER') || upper.includes('BOOT') || upper.includes('MZB'))
    return 'DLRG';
  if (
    upper.includes('KATS') ||
    upper.includes('SAN') ||
    upper.includes('BETREU') ||
    upper.includes('DEKON') ||
    upper.includes('ABC') ||
    upper.includes('FELDKOCH') ||
    upper.includes('HUNDE')
  )
    return 'KATS';
  if (
    upper.includes('POLIZEI') ||
    upper.includes('FUSTW') ||
    upper.includes('KRIPO') ||
    upper.includes('ORDNUNG')
  )
    return 'POL';
  if (upper.includes('BESTATT')) return 'BESTATTER';
  if (upper.includes('SEELSORGE') || upper.includes('PSNV')) return 'PSNV';
  if (upper.includes('ABSCHLEPP') || upper.includes('BERGUNG') || upper.includes('ÖLSPUR'))
    return 'BERGUNG';
  if (
    upper.includes('ENERGIE') ||
    upper.includes('GAS') ||
    upper.includes('WASSER-') ||
    upper.includes('NOTFALLMANAGER') ||
    upper.includes('SCHORNSTEIN') ||
    upper.includes('STATIK') ||
    upper.includes('TIER') ||
    upper.includes('PRESSE') ||
    upper.includes('FORST') ||
    upper.includes('VETERIN') ||
    upper.includes('UMWELT') ||
    upper.includes('AMTSVERW')
  )
    return 'VERSORGER';
  if (upper.includes('MEISTEREI') || upper.includes('BAUHOF')) return 'STRASSE';
  if (upper.includes('ELW') || upper.includes('KDOW')) return 'ELW';
  if (upper.includes('DLK') || upper.includes('TMF') || upper.includes('HAB')) return 'DLK';
  if (upper.includes('TLF') || upper.includes('GTLF') || upper.includes('PTLF') || upper.includes('FLF'))
    return 'TLF';
  if (
    upper.includes('RW') ||
    upper.includes('GW-') ||
    upper.includes('WLF') ||
    upper.includes('FWK') ||
    upper.includes('VRW') ||
    upper.includes('SW ') ||
    upper.includes('DROHNE')
  )
    return 'RW';
  return 'HLF';
}

/**
 * Extracts a crisp, exact vehicle/unit code to render inside the DV 102 SVG symbol
 * so e.g. FLF renders "FLF", TSF-W renders "TSF-W", HLF 20 renders "HLF 20",
 * KTW renders "KTW", and "FLF · Florian Rostock 11/29-01" renders "FLF".
 */
export function extractSymbolBadgeText(labelOrType?: string, fallbackCode?: string): string {
  const raw = (labelOrType || '').trim();
  if (!raw) return fallbackCode || '';

  // For brigade vehicles formatted as "HLF 20 · Florian Rostock 16/44-01", keep the type part
  let core = raw.split(' · ')[0].trim();

  // Handle known descriptive strings concisely
  const lower = core.toLowerCase();
  if (lower.startsWith('bestatter')) return 'BEST';
  if (lower.includes('notfallseelsorge') || lower.includes('psnv')) return 'PSNV';
  if (lower.startsWith('abschlepp')) return 'ABSCHL';
  if (lower.startsWith('schwerlast-bergung')) return 'KRAN';
  if (lower.startsWith('autobahn-')) return 'AM';
  if (lower.startsWith('autobahnpolizei')) return 'BAB-P';
  if (lower.startsWith('polizeihubschrauber')) return 'POL-H';
  if (lower.startsWith('kriminalpolizei')) return 'KRIPO';
  if (lower.startsWith('ordnungsamt')) return 'OA';
  if (lower.startsWith('amtsverwaltung')) return 'AMT';
  if (lower.startsWith('umwelt-')) return 'UMW';
  if (lower.startsWith('veterinär')) return 'VET';
  if (lower.startsWith('forstamt')) return 'FORST';
  if (lower.startsWith('energieversorger')) return 'STROM';
  if (lower.startsWith('gasversorger')) return 'GAS';
  if (lower.startsWith('wasser- / abwasser')) return 'WASS';
  if (lower.startsWith('db notfallmanager')) return 'DB-NM';
  if (lower.startsWith('schornsteinfeger')) return 'SCHORN';
  if (lower.startsWith('statiker')) return 'STATIK';
  if (lower.startsWith('tierrettung')) return 'TIER';
  if (lower.startsWith('bauhof')) return 'BAUHOF';
  if (lower.startsWith('pressesprecher')) return 'PRESSE';
  if (lower.startsWith('ölspurbeseitigung')) return 'ÖL-R';
  if (lower.startsWith('mehrzweckboot')) return 'MZB';
  if (lower.startsWith('drohneneinheit')) return 'UAV';
  if (lower.startsWith('rettungshundestaffel')) return 'RHS';
  if (lower.startsWith('feldkochherd')) return 'VERPFL';
  if (lower.startsWith('dlrg')) return 'DLRG';
  if (lower.startsWith('thw radlader')) return 'THW-BG';
  if (lower.startsWith('thw beleuchtung')) return 'THW-BL';
  if (lower.startsWith('thw wasser')) return 'THW-W';
  if (lower.startsWith('thw mzkw')) return 'MzKW';
  if (lower.startsWith('thw gkw')) return 'GKW';

  // Strip parenthetical explanations like "(Rettungswagen)" or "(Gefahrgut)"
  core = core.replace(/\s*\([^)]*\)/g, '').trim();

  // If formatted like "MTF / MTW" or "TMF / HAB" or "ELW-RD / OrgL", take the primary short token
  if (core.includes(' / ')) {
    core = core.split(' / ')[0].trim();
  }
  if (core.includes(' + ')) {
    core = core.split(' + ')[0].trim();
  }

  // Shorten a few classic longer vehicle designations neatly
  if (core.toUpperCase() === 'KTW TYP B') return 'KTW-B';
  if (core.toUpperCase() === 'GW-DEKON P') return 'DEKON';
  if (core.toUpperCase() === 'LF 20 KATS') return 'LF KatS';
  if (core.toUpperCase() === 'DLK 23/12') return 'DLK 23';
  if (core.toUpperCase() === 'DLK 18/12') return 'DLK 18';
  if (core.toUpperCase() === 'TLF 16/25') return 'TLF 16';
  if (core.toUpperCase() === 'LF 16/12') return 'LF 16';
  if (core.toUpperCase() === 'SW 2000') return 'SW2000';
  if (core.toUpperCase() === 'ABC-ERKKW') return 'ABC-E';
  if (core.toUpperCase() === 'TLF 4000 / 3000') return 'TLF';
  if (core.toUpperCase() === 'RW / THL') return 'RW';
  if (core.toUpperCase() === 'HLF / LF') return 'HLF';
  if (core.toUpperCase() === 'RTH / LANDEPLATZ') return 'RTH';
  if (core.toUpperCase() === 'NEF / NOTARZT') return 'NEF';
  if (core.toUpperCase() === 'KATS-EINHEIT') return 'KatS';

  if (core.length <= 8) return core;
  return core.slice(0, 7).trim();
}

function getFittedFontSize(text: string): number {
  const len = text.length;
  if (len <= 3) return 11;
  if (len === 4) return 9.4;
  if (len === 5) return 8.2;
  if (len === 6) return 7.1;
  return 6.2;
}

interface TacticalSymbolSvgProps {
  symbolType: string;
  badgeText?: string;
  size?: number;
  rotation?: number;
}

export const TacticalSymbolSvg: React.FC<TacticalSymbolSvgProps> = ({
  symbolType,
  badgeText,
  size = 44,
  rotation = 0,
}) => {
  const rotTransform = rotation ? `rotate(${rotation} 24 24)` : undefined;

  switch (symbolType) {
    // Führung: Gelbes Rechteck mit Flagge / Rahmen (DV 102)
    case 'EL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="10" width="36" height="24" rx="2" fill="#FACC15" stroke="#0F172A" strokeWidth="2.5" />
          <line x1="6" y1="34" x2="6" y2="44" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <rect x="6" y="10" width="36" height="5" fill="#0F172A" />
          <text x="24" y="28" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            EL
          </text>
        </svg>
      );

    case 'EAL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="11" width="36" height="24" rx="2" fill="#FEF08A" stroke="#0F172A" strokeWidth="2.5" />
          <line x1="6" y1="35" x2="6" y2="44" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <text x="24" y="28" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            EAL
          </text>
        </svg>
      );

    case 'BR':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <ellipse cx="24" cy="24" rx="19" ry="13" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <text x="24" y="28.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            BR
          </text>
        </svg>
      );

    case 'VA':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="17" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" />
          <path d="M24 13v22M13 24h22" stroke="#DC2626" strokeWidth="4" strokeLinecap="square" />
        </svg>
      );

    case 'AS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="17" fill="#FEF3C7" stroke="#0F172A" strokeWidth="2.5" />
          <text x="24" y="28.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            PA
          </text>
        </svg>
      );

    // Feuerwehr-Fahrzeuge (Rotes Grundzeichen / Gelb für ELW/KdoW mit Rädern nach DV 102)
    case 'HLF':
    case 'TLF':
    case 'DLK':
    case 'ELW':
    case 'RW': {
      const codeMap: Record<string, string> = {
        HLF: 'HLF',
        TLF: 'TLF',
        DLK: 'DLK',
        ELW: 'ELW',
        RW: 'RW',
      };
      const isElw = symbolType === 'ELW';
      const displayCode = extractSymbolBadgeText(badgeText, codeMap[symbolType]);
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill={isElw ? '#FACC15' : '#DC2626'}
            stroke="#0F172A"
            strokeWidth="2.2"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill={isElw ? '#0F172A' : '#FFFFFF'}
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'RTW': {
      const displayCode = extractSymbolBadgeText(badgeText, 'RTW');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#FFFFFF"
            stroke="#DC2626"
            strokeWidth="2.3"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#DC2626"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'NEF': {
      const displayCode = extractSymbolBadgeText(badgeText, 'NEF');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#FFFFFF"
            stroke="#DC2626"
            strokeWidth="2.4"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#DC2626"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'RTH': {
      const displayCode = extractSymbolBadgeText(badgeText, 'RTH');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="18" fill="#FACC15" stroke="#DC2626" strokeWidth="2.6" />
          <text
            x="24"
            y="28"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#0F172A"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'KATS': {
      const displayCode = extractSymbolBadgeText(badgeText, 'KatS');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#F97316"
            stroke="#0F172A"
            strokeWidth="2.2"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'THW': {
      const displayCode = extractSymbolBadgeText(badgeText, 'THW');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#1E3A8A"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'DLRG': {
      const displayCode = extractSymbolBadgeText(badgeText, 'DLRG');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#EAB308"
            stroke="#DC2626"
            strokeWidth="2.4"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#991B1B"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'POL': {
      const displayCode = extractSymbolBadgeText(badgeText, 'POL');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#1D4ED8"
            stroke="#0F172A"
            strokeWidth="2.2"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'BESTATTER': {
      const displayCode = extractSymbolBadgeText(badgeText, 'BEST');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#1E293B"
            stroke="#CBD5E1"
            strokeWidth="2.2"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#F8FAFC"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'PSNV': {
      const displayCode = extractSymbolBadgeText(badgeText, 'PSNV');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="26" rx="4" fill="#6D28D9" stroke="#FFFFFF" strokeWidth="2.2" />
          <text
            x="24"
            y="27"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'BERGUNG': {
      const displayCode = extractSymbolBadgeText(badgeText, 'BERG');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#D97706"
            stroke="#0F172A"
            strokeWidth="2.2"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'VERSORGER': {
      const displayCode = extractSymbolBadgeText(badgeText, 'VERS');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="26" rx="4" fill="#0F766E" stroke="#FFFFFF" strokeWidth="2.2" />
          <text
            x="24"
            y="27"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'STRASSE': {
      const displayCode = extractSymbolBadgeText(badgeText, 'AM');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="26" rx="4" fill="#EA580C" stroke="#FFFFFF" strokeWidth="2.2" />
          <text
            x="24"
            y="27"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    // Gefahren & Schadensereignisse (Rotes Dreieck DV 102)
    case 'BRAND':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,40 5,40" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.5" />
          <polygon points="24,5 43,40 5,40" fill="none" stroke="#0F172A" strokeWidth="1.5" />
          <path
            d="M24 18 C27 23, 30 26, 29 31 C28.5 34, 26.5 36, 24 36 C21.5 36, 19.5 34, 19 31 C18.5 27, 21.5 23, 24 18 Z"
            fill="#FEF08A"
          />
        </svg>
      );

    case 'THL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,40 5,40" fill="#EA580C" stroke="#0F172A" strokeWidth="2.2" />
          <text x="24" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            VU
          </text>
        </svg>
      );

    case 'ABC':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,40 5,40" fill="#F97316" stroke="#0F172A" strokeWidth="2.2" />
          <text x="24" y="34" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            ABC
          </text>
        </svg>
      );

    case 'EX':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,40 5,40" fill="#FACC15" stroke="#DC2626" strokeWidth="3" />
          <text x="24" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            EX
          </text>
        </svg>
      );

    case 'WIND':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <circle cx="24" cy="24" r="19" fill="#FFFFFF" fillOpacity="0.92" stroke="#0F172A" strokeWidth="2" />
            <line x1="24" y1="38" x2="24" y2="11" stroke="#0369A1" strokeWidth="3.5" strokeLinecap="round" />
            <polygon points="24,7 16,18 32,18" fill="#0369A1" />
          </g>
        </svg>
      );

    // Wasserversorgung (Blau)
    case 'UH':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="16" fill="none" stroke="#0F172A" strokeWidth="1.5" />
          <text x="24" y="29" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            H
          </text>
        </svg>
      );

    case 'UEH':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="9" y="9" width="30" height="30" rx="4" fill="#0369A1" stroke="#FFFFFF" strokeWidth="2.5" />
          <rect x="9" y="9" width="30" height="30" rx="4" fill="none" stroke="#0F172A" strokeWidth="1.5" />
          <text x="24" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            ÜH
          </text>
        </svg>
      );

    case 'OW':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="10" width="36" height="28" rx="4" fill="#0284C7" stroke="#0F172A" strokeWidth="2" />
          <path d="M10 22 Q15 17 20 22 T30 22 T38 22" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M10 29 Q15 24 20 29 T30 29 T38 29" fill="none" stroke="#BAE6FD" strokeWidth="2.2" />
        </svg>
      );

    case 'LWT':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="8,14 40,14 34,36 14,36" fill="#0EA5E9" stroke="#0F172A" strokeWidth="2.2" />
          <text x="24" y="29" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            LWT
          </text>
        </svg>
      );

    // Verkehr (A20 / B103)
    case 'SPERRUNG':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="17" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="17" fill="none" stroke="#0F172A" strokeWidth="1.5" />
          <rect x="12" y="20.5" width="24" height="7" rx="1.5" fill="#FFFFFF" />
        </svg>
      );

    case 'ANFAHRT':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <circle cx="24" cy="24" r="18" fill="#15803D" stroke="#FFFFFF" strokeWidth="2.5" />
            <line x1="24" y1="35" x2="24" y2="14" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
            <polygon points="24,9 16,19 32,19" fill="#FFFFFF" />
          </g>
        </svg>
      );

    default:
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="8" y="8" width="32" height="32" rx="4" fill="#DC2626" stroke="#0F172A" strokeWidth="2" />
          <text x="24" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">
            TZ
          </text>
        </svg>
      );
  }
};
