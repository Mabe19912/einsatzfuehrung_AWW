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
  einheiten: 'Einsatzfahrzeuge & Dienste',
  gebaeude: 'Gebäude & Objekte',
  zivilfahrzeuge: 'PKW, LKW & Fahrzeuge',
  infrastruktur: 'Infrastruktur & Anlagen',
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
  {
    type: 'FUE_ST',
    shortCode: 'FüSt',
    label: 'Führungsstelle (FüSt)',
    category: 'fuehrung',
    defaultLabel: 'Führungsstelle',
    description: 'Eingerichtete Führungsstelle nach FwDV 100 / DV 102',
  },
  {
    type: 'FUEGR',
    shortCode: 'FüGr',
    label: 'Führungsgruppe / Führungsstab',
    category: 'fuehrung',
    defaultLabel: 'Führungsgruppe',
    description: 'Führungsgruppe / Führungsunterstützung (DV 102)',
  },
  {
    type: 'UA',
    shortCode: 'UA',
    label: 'Unterabschnitt (UAL)',
    category: 'fuehrung',
    defaultLabel: 'Unterabschnitt 1.1',
    description: 'Unterabschnittsleitung innerhalb eines Einsatzabschnitts (FwDV 100)',
  },
  {
    type: 'SK',
    shortCode: 'SK',
    label: 'Schadenskonto (SK)',
    category: 'fuehrung',
    defaultLabel: 'Schadenskonto 1',
    description: 'Abgrenzbare Schadensstelle / Schadenskonto nach FwDV 100',
  },
  {
    type: 'SAMMEL',
    shortCode: 'SR',
    label: 'Sammelraum / Meldekopf',
    category: 'fuehrung',
    defaultLabel: 'Meldekopf / Sammelraum',
    description: 'Meldekopf am Bereitstellungsraum oder Sammelraum für Betroffene',
  },
  {
    type: 'BHP',
    shortCode: 'BHP',
    label: 'Behandlungsplatz (BHP)',
    category: 'fuehrung',
    defaultLabel: 'Behandlungsplatz',
    description: 'Behandlungsplatz / Sichtung bei MANV nach DV 102',
  },
  {
    type: 'SANEL',
    shortCode: 'SanEL',
    label: 'Sanitätseinsatzleitung (SanEL)',
    category: 'fuehrung',
    defaultLabel: 'SanEL / EL RD',
    description: 'Führungsstelle Rettungsdienst & Sanitätsdienst (LNA + OrgL)',
  },
  {
    type: 'LNA',
    shortCode: 'LNA',
    label: 'Leitender Notarzt (LNA)',
    category: 'fuehrung',
    defaultLabel: 'LNA',
    description: 'Medizinische Einsatzleitung & Sichtungsverantwortung bei MANV',
  },
  {
    type: 'ORGL',
    shortCode: 'OrgL',
    label: 'Organisatorischer Leiter RD (OrgL)',
    category: 'fuehrung',
    defaultLabel: 'OrgL RD',
    description: 'Organisatorisch-taktische Leitung Rettungsdienst & Abtransport',
  },
  {
    type: 'PABL',
    shortCode: 'PAbl',
    label: 'Patientenablage (PAbl)',
    category: 'fuehrung',
    defaultLabel: 'Patientenablage',
    description: 'Erstablage für Verletzte im Übergang Gefahrenbereich → Sichtung',
  },
  {
    type: 'SICHTUNG',
    shortCode: 'TRIAGE',
    label: 'Sichtungsstelle / Triage',
    category: 'fuehrung',
    defaultLabel: 'Sichtung / Triage',
    description: 'Eingangssichtung nach SK I (Rot), SK II (Gelb), SK III (Grün), SK IV (Blau)',
  },
  {
    type: 'BHP25',
    shortCode: 'BHP 25',
    label: 'Behandlungsplatz BHP 25 (KatS)',
    category: 'fuehrung',
    defaultLabel: 'BHP 25',
    description: 'Behandlungsplatz für bis zu 25 Patienten pro Stunde (KatS / SEG)',
  },
  {
    type: 'BHP50',
    shortCode: 'BHP 50',
    label: 'Behandlungsplatz BHP 50 (MTF)',
    category: 'fuehrung',
    defaultLabel: 'BHP 50 (MTF)',
    description: 'Großbehandlungsplatz der Medical Task Force (Bund / BBK)',
  },
  {
    type: 'SK1_ROT',
    shortCode: 'SK I',
    label: 'Behandlungszone SK I – Rot (Sofort)',
    category: 'fuehrung',
    defaultLabel: 'Zone SK I (Rot)',
    description: 'Akute Lebensgefahr – Sofortbehandlung & prioritärer Abtransport',
  },
  {
    type: 'SK2_GELB',
    shortCode: 'SK II',
    label: 'Behandlungszone SK II – Gelb (Dringend)',
    category: 'fuehrung',
    defaultLabel: 'Zone SK II (Gelb)',
    description: 'Schwer verletzt – aufgeschobene Behandlungsdringlichkeit',
  },
  {
    type: 'SK3_GRUEN',
    shortCode: 'SK III',
    label: 'Behandlungszone SK III – Grün (Leicht)',
    category: 'fuehrung',
    defaultLabel: 'Zone SK III (Grün)',
    description: 'Leicht verletzt – spätere ambulante Behandlung / Sammelbereich',
  },
  {
    type: 'SK4_BLAU',
    shortCode: 'SK IV',
    label: 'Behandlungszone SK IV – Blau (Abwartend)',
    category: 'fuehrung',
    defaultLabel: 'Zone SK IV (Blau)',
    description: 'Ohne Überlebenschance / abwartende palliative Betreuung',
  },
  {
    type: 'TOTENSAMMEL',
    shortCode: 'EX/†',
    label: 'Totensammelstelle (Schwarz)',
    category: 'fuehrung',
    defaultLabel: 'Totensammelstelle',
    description: 'Abgeschirmter Bereich für Verstorbene (Übergabe Polizei / Bestatter)',
  },
  {
    type: 'RMHP',
    shortCode: 'RMHP',
    label: 'Rettungsmittelhalteplatz (RMHP)',
    category: 'fuehrung',
    defaultLabel: 'RMHP',
    description: 'Halte- und Bereitstellungsplatz für anrückende RTW / KTW / KTW-B',
  },
  {
    type: 'LADEZONE',
    shortCode: 'LADE',
    label: 'Ladezone / Patientenabtransport',
    category: 'fuehrung',
    defaultLabel: 'Ladezone Abtransport',
    description: 'Übergabe- und Einladezone für den geregelten Patientenabtransport',
  },
  {
    type: 'BETREUUNG',
    shortCode: 'BtP',
    label: 'Betreuungsplatz / Unverletzte',
    category: 'fuehrung',
    defaultLabel: 'Betreuungsplatz',
    description: 'Sammel- und Betreuungsstelle für unverletzte Betroffene & Angehörige',
  },
  {
    type: 'DEKON_V',
    shortCode: 'DEK-V',
    label: 'Verletzten-Dekontamination (Dekon-V)',
    category: 'fuehrung',
    defaultLabel: 'Dekon-V (Verletzte)',
    description: 'Dekontaminationsstelle für verletzte Personen (KatS / MTF CBRN)',
  },
  {
    type: 'DEKON',
    shortCode: 'DEKON',
    label: 'Dekontaminationsplatz',
    category: 'fuehrung',
    defaultLabel: 'Dekon-Platz',
    description: 'Dekontaminationsstelle für Personen oder Gerät (ABC / CBRN)',
  },

  // Einheiten, Fahrzeuge, RD, KatS & weitere Einsatzpartner
  {
    type: 'TRUPP',
    shortCode: 'Tr',
    label: 'Trupp (DV 102 · 1 Punkt)',
    category: 'einheiten',
    defaultLabel: 'Angriffstrupp',
    description: 'Taktische Einheit Trupp (1/1 bis 1/2) nach DV 102',
  },
  {
    type: 'GRUPPE',
    shortCode: 'Gr',
    label: 'Gruppe (DV 102 · 2 Punkte)',
    category: 'einheiten',
    defaultLabel: 'Löschgruppe 1/8',
    description: 'Taktische Einheit Gruppe (1/8) nach DV 102',
  },
  {
    type: 'ZUG',
    shortCode: 'Zug',
    label: 'Zug (DV 102 · 3 Punkte)',
    category: 'einheiten',
    defaultLabel: 'Löschzug 1/3/18',
    description: 'Taktische Einheit Zug (1/3/18) nach DV 102',
  },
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
    type: 'GRTW',
    shortCode: 'GRTW',
    label: 'Großraumrettungswagen (GRTW)',
    category: 'einheiten',
    defaultLabel: 'GRTW',
    description: 'MANV-Großraumrettungswagen für mehrere liegende oder sitzende Patienten',
  },
  {
    type: 'GW_SAN',
    shortCode: 'GW-San',
    label: 'GW-San / SEG-Behandlung (KatS)',
    category: 'einheiten',
    defaultLabel: 'GW-San',
    description: 'Gerätewagen Sanität / Behandlungsplatz-Komponente Katastrophenschutz',
  },
  {
    type: 'KTW_B',
    shortCode: 'KTW-B',
    label: 'KTW Typ B / NKTW (KatS)',
    category: 'einheiten',
    defaultLabel: 'KTW Typ B',
    description: 'Katastrophenschutz-Krankentransportwagen für 2 liegende Patienten',
  },
  {
    type: 'KATS',
    shortCode: 'KatS',
    label: 'Katastrophenschutz (San/Bt/Verpfl)',
    category: 'einheiten',
    defaultLabel: 'KatS-Einheit',
    description: 'GW-Bt, Verpflegung, TeSi, ELW KatS oder ABC-Erkunder',
  },
  {
    type: 'MTF_FUE',
    shortCode: 'MTF Fü',
    label: 'MTF Führung (FüKW / ELW / KdoW)',
    category: 'einheiten',
    defaultLabel: 'MTF Führung',
    description: 'Medical Task Force (Bund / BBK) – Teileinheit Führung',
  },
  {
    type: 'MTF_BEH',
    shortCode: 'MTF Beh',
    label: 'MTF Behandlung (GW-San / LKW-BHP / ArztTrKW)',
    category: 'einheiten',
    defaultLabel: 'MTF Behandlung',
    description: 'Medical Task Force (Bund / BBK) – Teileinheit Behandlung (BHP 50)',
  },
  {
    type: 'MTF_TRANS',
    shortCode: 'MTF Tr',
    label: 'MTF Patiententransport (KTW-B ZS)',
    category: 'einheiten',
    defaultLabel: 'MTF Transport',
    description: 'Medical Task Force (Bund / BBK) – Teileinheit Patiententransport',
  },
  {
    type: 'MTF_DEKON',
    shortCode: 'MTF Dek',
    label: 'MTF Dekon-V (GW-Dekon V)',
    category: 'einheiten',
    defaultLabel: 'MTF Dekon-V',
    description: 'Medical Task Force (Bund / BBK) – Teileinheit Verletzten-Dekontamination',
  },
  {
    type: 'MTF_LOG',
    shortCode: 'MTF Log',
    label: 'MTF Logistik & Versorgung (GW-Log)',
    category: 'einheiten',
    defaultLabel: 'MTF Logistik',
    description: 'Medical Task Force (Bund / BBK) – Teileinheit Logistik & Technik',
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
  {
    type: 'ANGRIFF',
    shortCode: 'ANG',
    label: 'Angriffsrichtung (DV 102)',
    category: 'gefahren',
    defaultLabel: 'Angriffsrichtung',
    description: 'Hauptangriffsrichtung / Strahlrohrvornahme (drehbar)',
    rotatable: true,
  },
  {
    type: 'RIEGEL',
    shortCode: 'RIG',
    label: 'Riegelstellung / Auffanglinie',
    category: 'gefahren',
    defaultLabel: 'Riegelstellung',
    description: 'Riegelstellung gegen Brandausbreitung (drehbar)',
    rotatable: true,
  },
  {
    type: 'ABSPERR',
    shortCode: 'ABS',
    label: 'Absperrgrenze / Gefahrenbereich',
    category: 'gefahren',
    defaultLabel: 'Gefahrenbereich',
    description: 'Markierung Absperr- und Gefahrenbereich nach DV 102',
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
  {
    type: 'VERST',
    shortCode: 'VP',
    label: 'Verstärkerpumpe (DV 102)',
    category: 'wasser',
    defaultLabel: 'Verstärkerpumpe',
    description: 'Zwischenpumpe / Wasserförderung lange Wegstrecke',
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

  // Gebäude & Objekte (Symbolbilder)
  {
    type: 'WOHNHAUS',
    shortCode: 'HAUS',
    label: 'Wohnhaus / Einfamilienhaus',
    category: 'gebaeude',
    defaultLabel: 'Wohnhaus',
    description: 'Einfamilienhaus, Doppelhaus oder Wohngebäude',
  },
  {
    type: 'MEHRFAMILIENHAUS',
    shortCode: 'MFH',
    label: 'Mehrfamilienhaus / Wohnblock',
    category: 'gebaeude',
    defaultLabel: 'Mehrfamilienhaus',
    description: 'Mehrgeschossiges Wohngebäude / Reihenhauszeile',
  },
  {
    type: 'HOCHHAUS',
    shortCode: 'HH',
    label: 'Hochhaus / Großobjekt',
    category: 'gebaeude',
    defaultLabel: 'Hochhaus / Objekt',
    description: 'Sonderbau, Hochhaus oder Einkaufszentrum (z. B. Ostsee-Park)',
  },
  {
    type: 'INDUSTRIEHALLE',
    shortCode: 'HALLE',
    label: 'Industrie- / Gewerbehalle',
    category: 'gebaeude',
    defaultLabel: 'Gewerbehalle',
    description: 'Lagerhalle, Werkstatt, Produktions- oder Gewerbeobjekt',
  },
  {
    type: 'SCHEUNE',
    shortCode: 'SCHEUNE',
    label: 'Scheune / Stall / Landwirtschaft',
    category: 'gebaeude',
    defaultLabel: 'Scheune / Stall',
    description: 'Landwirtschaftliches Gebäude, Stallung oder Strohlager',
  },
  {
    type: 'SCHULE_KITA',
    shortCode: 'SCHULE',
    label: 'Schule / Kita / Versammlung',
    category: 'gebaeude',
    defaultLabel: 'Schule / Kita',
    description: 'Schulgebäude, Kindergarten oder Gemeindezentrum',
  },
  {
    type: 'KRANKENHAUS',
    shortCode: 'KH',
    label: 'Krankenhaus / Pflegeheim',
    category: 'gebaeude',
    defaultLabel: 'Pflegeheim / Klinik',
    description: 'Seniorenheim, Pflegeeinrichtung oder medizinisches Objekt',
  },
  {
    type: 'TANKSTELLE',
    shortCode: 'TANK',
    label: 'Tankstelle / Kraftstofflager',
    category: 'gebaeude',
    defaultLabel: 'Tankstelle',
    description: 'Tankstelle, Zapfsäulen oder Kraftstoff-/Öltank',
  },
  {
    type: 'BIOGAS',
    shortCode: 'BIOGAS',
    label: 'Biogasanlage / Silo',
    category: 'gebaeude',
    defaultLabel: 'Biogasanlage',
    description: 'Biogas-Fermenter, Güllelager oder landwirtschaftliches Silo',
  },
  {
    type: 'WALD_FLAECHE',
    shortCode: 'WALD',
    label: 'Wald / Feld / Vegetation',
    category: 'gebaeude',
    defaultLabel: 'Wald / Vegetationsfläche',
    description: 'Waldstück, Küstenwald, Acker oder Böschungsfläche',
  },

  // Zivile Fahrzeuge (Symbolbilder, drehbar für VU-Lageskizzen)
  {
    type: 'PKW',
    shortCode: 'PKW',
    label: 'PKW / Auto',
    category: 'zivilfahrzeuge',
    defaultLabel: 'PKW',
    description: 'Beteiligter PKW / Unfallfahrzeug (drehbar)',
    rotatable: true,
  },
  {
    type: 'PKW_E',
    shortCode: 'E-PKW',
    label: 'Elektro- / Hybridfahrzeug (HV)',
    category: 'zivilfahrzeuge',
    defaultLabel: 'E-Auto (HV)',
    description: 'Hochvolt-PKW / Elektro- oder Hybridfahrzeug (drehbar)',
    rotatable: true,
  },
  {
    type: 'LKW',
    shortCode: 'LKW',
    label: 'LKW / Sattelzug',
    category: 'zivilfahrzeuge',
    defaultLabel: 'LKW / Sattelzug',
    description: 'Schwerlast-LKW, Gliederzug oder Sattelauflieger (drehbar)',
    rotatable: true,
  },
  {
    type: 'GEFAHRGUT_LKW',
    shortCode: 'ADR-LKW',
    label: 'Gefahrgut-LKW / Tankwagen',
    category: 'zivilfahrzeuge',
    defaultLabel: 'Tank- / Gefahrgut-LKW',
    description: 'Tankfahrzeug oder Gefahrguttransporter mit Warntafel (drehbar)',
    rotatable: true,
  },
  {
    type: 'BUS',
    shortCode: 'BUS',
    label: 'Linien- / Reisebus',
    category: 'zivilfahrzeuge',
    defaultLabel: 'Bus',
    description: 'Linienbus, Schulbus oder Reisebus (MANV-Potenzial, drehbar)',
    rotatable: true,
  },
  {
    type: 'TRANSPORTER',
    shortCode: 'VAN',
    label: 'Transporter / Wohnmobil',
    category: 'zivilfahrzeuge',
    defaultLabel: 'Transporter / Camper',
    description: 'Kleintransporter, Lieferwagen oder Wohnmobil (drehbar)',
    rotatable: true,
  },
  {
    type: 'TRAKTOR',
    shortCode: 'AGRAR',
    label: 'Traktor / Landmaschine',
    category: 'zivilfahrzeuge',
    defaultLabel: 'Traktor / Maschine',
    description: 'Traktor, Mähdrescher oder Baumaschine (drehbar)',
    rotatable: true,
  },
  {
    type: 'MOTORRAD',
    shortCode: 'KRAD',
    label: 'Motorrad / Zweirad',
    category: 'zivilfahrzeuge',
    defaultLabel: 'Motorrad',
    description: 'Motorrad, Roller oder Fahrrad bei VU (drehbar)',
    rotatable: true,
  },
  {
    type: 'ZUG_BAHN',
    shortCode: 'ZUG',
    label: 'Zug / Schienenfahrzeug',
    category: 'zivilfahrzeuge',
    defaultLabel: 'Zug / Bahn',
    description: 'Regionalzug, Güterzug oder Triebwagen auf Bahnstrecke',
    rotatable: true,
  },

  // Infrastruktur & Anlagen (Symbolbilder)
  {
    type: 'STRASSE_A20',
    shortCode: 'STR',
    label: 'Straße / Autobahnabschnitt',
    category: 'infrastruktur',
    defaultLabel: 'Fahrbahn / Straße',
    description: 'Fahrbahn, Kreuzung oder A20/B103-Spur für Skizzen (drehbar)',
    rotatable: true,
  },
  {
    type: 'BRUECKE',
    shortCode: 'BRÜCKE',
    label: 'Brücke / Überführung',
    category: 'infrastruktur',
    defaultLabel: 'Brücke / Überführung',
    description: 'Straßen-, Autobahn- oder Warnow-Brücke (drehbar)',
    rotatable: true,
  },
  {
    type: 'BAHNSTRECKE',
    shortCode: 'BAHN',
    label: 'Bahnstrecke / Bahnübergang',
    category: 'infrastruktur',
    defaultLabel: 'Bahnübergang / Gleis',
    description: 'DB-Gleisanlage, Oberleitung oder Bahnübergang (drehbar)',
    rotatable: true,
  },
  {
    type: 'STROM_TRAFO',
    shortCode: 'TRAFO',
    label: 'Trafostation / Hochspannung',
    category: 'infrastruktur',
    defaultLabel: 'Strom / Trafo',
    description: 'Trafostation, Freileitung oder Hochspannungsgefahr',
  },
  {
    type: 'GASLEITUNG',
    shortCode: 'GAS',
    label: 'Gasleitung / Absperrschieber',
    category: 'infrastruktur',
    defaultLabel: 'Gasleitung / Schieber',
    description: 'Gas-Hauptleitung, Hausanschluss oder Absperrarmatur',
  },
  {
    type: 'WINDKRAFT',
    shortCode: 'WEA',
    label: 'Windkraftanlage (WEA)',
    category: 'infrastruktur',
    defaultLabel: 'Windkraftanlage',
    description: 'Windenergieanlage (z. B. Stäbelow / Ziesendorf / Kritzmow)',
  },
  {
    type: 'PV_ANLAGE',
    shortCode: 'PV',
    label: 'Photovoltaik / Solarpark',
    category: 'infrastruktur',
    defaultLabel: 'PV-Anlage / Solar',
    description: 'Photovoltaik-Dachanlage, Freiflächen-Solarpark oder Batteriespeicher',
  },
  {
    type: 'GEWAESSER',
    shortCode: 'FLUSS',
    label: 'Fluss / Graben / Gewässer',
    category: 'infrastruktur',
    defaultLabel: 'Gewässer / Graben',
    description: 'Warnow, Bachlauf, Graben oder Überflutungsbereich (drehbar)',
    rotatable: true,
  },
  {
    type: 'HUBSCHRAUBER_LP',
    shortCode: 'H-LP',
    label: 'Hubschrauber-Landeplatz (H)',
    category: 'infrastruktur',
    defaultLabel: 'Landeplatz (H)',
    description: 'Ausgeleuchteter & gesicherter Hubschrauber-Landeplatz',
  },
  {
    type: 'PERSON_VERMISST',
    shortCode: 'PERS',
    label: 'Person / Verletzte / Betroffene',
    category: 'infrastruktur',
    defaultLabel: 'Person / Betroffene',
    description: 'Standort vermisster, verletzter oder zu betreuender Personen',
  },
];

export function getTacticalSymbol(type: string): TacticalSymbolDefinition {
  return TACTICAL_SYMBOLS.find((s) => s.type === type) || TACTICAL_SYMBOLS[0];
}

export function mapVehicleTypeToTacticalSymbol(vehicleType: string): string {
  const upper = vehicleType.toUpperCase();

  // Medical Task Force (MTF / Bund) — check before generic KatS/MTW/ELW rules
  if (upper.includes('MTF') && !upper.includes('MTF / MTW')) {
    if (upper.includes('DEKON')) return 'MTF_DEKON';
    if (upper.includes('LOG') || upper.includes('TECHNIK') || upper.includes('VERS')) return 'MTF_LOG';
    if (upper.includes('KTW') || upper.includes('TRANS')) return 'MTF_TRANS';
    if (upper.includes('SAN') || upper.includes('BHP') || upper.includes('ARZT') || upper.includes('BEH'))
      return 'MTF_BEH';
    return 'MTF_FUE';
  }
  if (upper.includes('ARZTTRKW') || upper.includes('LKW-BHP')) return 'MTF_BEH';
  if (upper.includes('GW-DEKON V') || upper.includes('DEKON-V') || upper.includes('DEKON V'))
    return 'MTF_DEKON';

  // Rettungsdienst Führung & Sonderfahrzeuge
  if (upper.includes('SANEL')) return 'SANEL';
  if (upper.includes('LNA')) return 'LNA';
  if (upper.includes('ORGL')) return 'ORGL';
  if (upper.includes('GRTW')) return 'GRTW';
  if (upper.includes('ELW-RD') || upper.includes('NEF') || upper.includes('NAW')) return 'NEF';
  if (upper.includes('RTH') || upper.includes('ITH') || upper.includes('HUBSCHRAUBER')) return 'RTH';
  if (upper.includes('KTW TYP B') || upper.includes('NKTW') || upper.includes('SEG-TRANS')) return 'KTW_B';
  if (upper.includes('GW-SAN') || upper.includes('SEG-BEH')) return 'GW_SAN';
  if (upper.includes('RTW') || upper.includes('KTW') || upper.includes('ITW')) return 'RTW';
  if (upper.includes('THW')) return 'THW';
  if (upper.includes('DLRG') || upper.includes('WASSER') || upper.includes('BOOT') || upper.includes('MZB'))
    return 'DLRG';
  if (upper.includes('SEELSORGE') || upper.includes('PSNV')) return 'PSNV';
  if (
    upper.includes('KATS') ||
    upper.includes('SAN') ||
    upper.includes('BETREU') ||
    upper.includes('BTKOMBI') ||
    upper.includes('BTLKW') ||
    upper.includes('GW-BT') ||
    upper.includes('GW-TESI') ||
    upper.includes('DEKON') ||
    upper.includes('ABC') ||
    upper.includes('FELDKOCH') ||
    upper.includes('FKH') ||
    upper.includes('VERPFLEG') ||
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
  const upperCore = core.toUpperCase();
  if (upperCore.includes('ARZTTRKW')) return 'ArztKW';
  if (upperCore.includes('LKW-BHP') || upperCore.includes('BEHANDLUNGSPLATZ')) return 'LKW-BHP';
  if (upperCore.includes('GW-DEKON V') || upperCore.includes('DEKON V')) return 'Dek-V';
  if (upperCore.includes('GW-SAN MTF')) return 'GW-San';
  if (upperCore.includes('FÜKW MTF')) return 'FüKW';
  if (upperCore.includes('ELW 1 MTF')) return 'ELW MTF';
  if (upperCore.includes('KDOW MTF')) return 'KdoW';
  if (upperCore.includes('MTW FÜHRUNG MTF')) return 'MTW Fü';
  if (upperCore.includes('MTW TRANSPORT')) return 'MTW Tr';
  if (upperCore.includes('GW-LOGISTIK MTF')) return 'GW-Log';
  if (upperCore.includes('LKW-TECHNIK')) return 'LKW-Log';
  if (upperCore.includes('MTW VERSORGUNG')) return 'MTW Log';
  if (upperCore.includes('KDOW LNA')) return 'LNA';
  if (upperCore.includes('KDOW ORGL')) return 'OrgL';
  if (upperCore.includes('SEG-BEHANDL')) return 'SEG-B';
  if (upperCore.includes('SEG-TRANS')) return 'SEG-T';
  if (upperCore.includes('GW-TESI')) return 'GW-TeSi';
  if (upperCore.includes('BTKOMBI')) return 'BtKombi';
  if (upperCore === 'KTW TYP B') return 'KTW-B';
  if (upperCore === 'GW-DEKON P') return 'DEKON';
  if (upperCore === 'LF 20 KATS') return 'LF KatS';
  if (upperCore === 'DLK 23/12') return 'DLK 23';
  if (upperCore === 'DLK 18/12') return 'DLK 18';
  if (upperCore === 'TLF 16/25') return 'TLF 16';
  if (upperCore === 'LF 16/12') return 'LF 16';
  if (upperCore === 'SW 2000') return 'SW2000';
  if (upperCore === 'ABC-ERKKW') return 'ABC-E';
  if (upperCore === 'TLF 4000 / 3000') return 'TLF';
  if (upperCore === 'RW / THL') return 'RW';
  if (upperCore === 'HLF / LF') return 'HLF';
  if (upperCore === 'RTH / LANDEPLATZ') return 'RTH';
  if (upperCore === 'NEF / NOTARZT') return 'NEF';
  if (upperCore === 'KATS-EINHEIT') return 'KatS';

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

    case 'FUE_ST':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="7" y="10" width="34" height="22" rx="1.5" fill="#FACC15" stroke="#0F172A" strokeWidth="2.4" />
          <line x1="7" y1="32" x2="7" y2="44" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <rect x="7" y="10" width="34" height="4.5" fill="#0F172A" />
          <circle cx="24" cy="6" r="2.6" fill="#0F172A" />
          <text x="24" y="26.5" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            FüSt
          </text>
        </svg>
      );

    case 'FUEGR':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="19" cy="9" r="2.6" fill="#0F172A" />
          <circle cx="29" cy="9" r="2.6" fill="#0F172A" />
          <rect x="6" y="14" width="36" height="24" rx="2" fill="#FACC15" stroke="#0F172A" strokeWidth="2.4" />
          <text x="24" y="30" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            FüGr
          </text>
        </svg>
      );

    case 'UA':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="7" y="11" width="34" height="22" rx="2" fill="#FEF9C3" stroke="#0F172A" strokeWidth="2.3" strokeDasharray="5 2.5" />
          <line x1="7" y1="33" x2="7" y2="44" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
          <text x="24" y="26.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            UAL
          </text>
        </svg>
      );

    case 'SK':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,24 24,43 5,24" fill="#FEE2E2" stroke="#B91C1C" strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="24,10 38,24 24,38 10,24" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.4" />
          <text x="24" y="28" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#B91C1C" fontFamily="JetBrains Mono, monospace">
            SK
          </text>
        </svg>
      );

    case 'SAMMEL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <ellipse cx="24" cy="24" rx="19" ry="13" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.4" strokeDasharray="5 2.5" />
          <text x="24" y="28" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            MK/SR
          </text>
        </svg>
      );

    case 'BHP':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="28" rx="3" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.6" />
          <path d="M16 17v14M11 24h10" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="square" />
          <text x="32" y="28" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            BHP
          </text>
        </svg>
      );

    case 'SANEL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="9" width="38" height="26" rx="2.5" fill="#FACC15" stroke="#0F172A" strokeWidth="2.4" />
          <rect x="5" y="9" width="11" height="26" rx="1.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
          <path d="M10.5 16v12M6.8 22h7.4" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="square" />
          <text x="29.5" y="25.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            SanEL
          </text>
          <line x1="6" y1="35" x2="6" y2="45" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'LNA':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="9" width="38" height="26" rx="3" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" />
          <rect x="5" y="9" width="38" height="7" rx="1.5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />
          <path d="M13 21v10M9 26h8" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="square" />
          <text x="30" y="29.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            LNA
          </text>
        </svg>
      );

    case 'ORGL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="9" width="38" height="26" rx="3" fill="#FACC15" stroke="#0F172A" strokeWidth="2.4" />
          <rect x="5" y="29" width="38" height="6" rx="1" fill="#DC2626" />
          <text x="24" y="24" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            OrgL
          </text>
        </svg>
      );

    case 'PABL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="28" rx="3" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 2.5" />
          <path d="M14 17v14M9.5 24h9" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="square" />
          <text x="31" y="27.5" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            PAbl
          </text>
        </svg>
      );

    case 'SICHTUNG':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="9" width="38" height="30" rx="3" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="7" y="11" width="8.5" height="9" fill="#EF4444" />
          <rect x="15.5" y="11" width="8.5" height="9" fill="#FACC15" />
          <rect x="24" y="11" width="8.5" height="9" fill="#22C55E" />
          <rect x="32.5" y="11" width="8.5" height="9" fill="#3B82F6" />
          <text x="24" y="33" textAnchor="middle" fontSize="8.3" fontWeight="900" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            TRIAGE
          </text>
        </svg>
      );

    case 'BHP25':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="4" y="9" width="40" height="30" rx="3" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.6" />
          <path d="M13.5 16.5v15M8.5 24h10" stroke="#DC2626" strokeWidth="3" strokeLinecap="square" />
          <text x="31" y="23" textAnchor="middle" fontSize="8" fontWeight="800" fill="#64748B" fontFamily="JetBrains Mono, monospace">
            BHP
          </text>
          <text x="31" y="33" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            25
          </text>
        </svg>
      );

    case 'BHP50':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="4" y="9" width="40" height="30" rx="3" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2.8" />
          <rect x="4" y="9" width="40" height="6.5" rx="1.5" fill="#1D4ED8" />
          <text x="24" y="14.2" textAnchor="middle" fontSize="5.8" fontWeight="800" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            MTF · BUND
          </text>
          <path d="M13.5 20.5v13M8.5 27h10" stroke="#DC2626" strokeWidth="3" strokeLinecap="square" />
          <text x="31" y="30.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            BHP50
          </text>
        </svg>
      );

    case 'SK1_ROT':
    case 'SK2_GELB':
    case 'SK3_GRUEN':
    case 'SK4_BLAU':
    case 'TOTENSAMMEL': {
      const triageConfig: Record<string, { bg: string; fg: string; stroke: string; code: string }> = {
        SK1_ROT: { bg: '#DC2626', fg: '#FFFFFF', stroke: '#FFFFFF', code: 'SK I' },
        SK2_GELB: { bg: '#FACC15', fg: '#0F172A', stroke: '#0F172A', code: 'SK II' },
        SK3_GRUEN: { bg: '#16A34A', fg: '#FFFFFF', stroke: '#FFFFFF', code: 'SK III' },
        SK4_BLAU: { bg: '#2563EB', fg: '#FFFFFF', stroke: '#FFFFFF', code: 'SK IV' },
        TOTENSAMMEL: { bg: '#0F172A', fg: '#F8FAFC', stroke: '#CBD5E1', code: 'EX / †' },
      };
      const cfg = triageConfig[symbolType];
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="28" rx="4" fill={cfg.bg} stroke={cfg.stroke} strokeWidth="2.4" />
          <text
            x="24"
            y="28"
            textAnchor="middle"
            fontSize={cfg.code.length > 5 ? '8.5' : '10.5'}
            fontWeight="900"
            fill={cfg.fg}
            fontFamily="JetBrains Mono, monospace"
          >
            {cfg.code}
          </text>
        </svg>
      );
    }

    case 'RMHP':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="28" rx="4" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" />
          <rect x="5" y="10" width="38" height="7" rx="2" fill="#DC2626" />
          <text x="24" y="15.5" textAnchor="middle" fontSize="6" fontWeight="800" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            HALTEPLATZ
          </text>
          <text x="24" y="31.5" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            RMHP
          </text>
        </svg>
      );

    case 'LADEZONE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="28" rx="3" fill="#FFFFFF" stroke="#15803D" strokeWidth="2.6" />
          <polygon points="34,15 41,24 34,33 34,27 28,27 28,21 34,21" fill="#15803D" />
          <text x="17" y="27.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            LADE
          </text>
        </svg>
      );

    case 'BETREUUNG':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="10" width="36" height="28" rx="3" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.4" />
          <polyline points="11,22 24,13 37,22" fill="none" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="24" y="33" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            BtP
          </text>
        </svg>
      );

    case 'DEKON_V':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="5" y="10" width="38" height="28" rx="3" fill="#EA580C" stroke="#0F172A" strokeWidth="2.4" />
          <rect x="7" y="12" width="12" height="24" rx="1.5" fill="#FFFFFF" />
          <path d="M13 17.5v13M8.8 24h8.4" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="square" />
          <text x="31" y="27.5" textAnchor="middle" fontSize="8.4" fontWeight="900" fill="#FEF08A" fontFamily="JetBrains Mono, monospace">
            DEK-V
          </text>
        </svg>
      );

    case 'DEKON':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="10" width="36" height="28" rx="3" fill="#EA580C" stroke="#0F172A" strokeWidth="2.4" />
          <line x1="12" y1="16" x2="36" y2="32" stroke="#FEF08A" strokeWidth="2.2" />
          <line x1="36" y1="16" x2="12" y2="32" stroke="#FEF08A" strokeWidth="2.2" />
          <rect x="10" y="18.5" width="28" height="11" rx="1.5" fill="#0F172A" />
          <text x="24" y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FEF08A" fontFamily="JetBrains Mono, monospace">
            DEKON
          </text>
        </svg>
      );

    // Taktische Einheiten nach DV 102 (Trupp / Gruppe / Zug)
    case 'TRUPP':
    case 'GRUPPE':
    case 'ZUG': {
      const dotPositions =
        symbolType === 'TRUPP'
          ? [24]
          : symbolType === 'GRUPPE'
            ? [18.5, 29.5]
            : [14, 24, 34];
      const fallbackText = symbolType === 'TRUPP' ? 'Trupp' : symbolType === 'GRUPPE' ? 'Gruppe' : 'Zug';
      const displayCode = extractSymbolBadgeText(badgeText, fallbackText);
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          {dotPositions.map((cx) => (
            <circle key={cx} cx={cx} cy="9" r="2.8" fill="#0F172A" stroke="#FFFFFF" strokeWidth="0.9" />
          ))}
          <rect x="6" y="15" width="36" height="24" rx="2" fill="#DC2626" stroke="#0F172A" strokeWidth="2.3" />
          <text
            x="24"
            y="30.5"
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

    case 'ANGRIFF':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <line x1="7" y1="24" x2="32" y2="24" stroke="#DC2626" strokeWidth="5" strokeLinecap="round" />
            <polygon points="43,24 27,13 27,35" fill="#DC2626" stroke="#0F172A" strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="7" y1="24" x2="29" y2="24" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="4 3" />
          </g>
        </svg>
      );

    case 'RIEGEL':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <line x1="8" y1="28" x2="40" y2="28" stroke="#0F172A" strokeWidth="5.5" strokeLinecap="round" />
            <line x1="8" y1="28" x2="40" y2="28" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="13" y1="28" x2="13" y2="15" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
            <line x1="24" y1="28" x2="24" y2="12" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
            <line x1="35" y1="28" x2="35" y2="15" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
            <polygon points="13,11 9.5,17 16.5,17" fill="#DC2626" />
            <polygon points="24,8 20.5,14 27.5,14" fill="#DC2626" />
            <polygon points="35,11 31.5,17 38.5,17" fill="#DC2626" />
          </g>
        </svg>
      );

    case 'ABSPERR':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="12" width="36" height="24" rx="3" fill="#FEF3C7" stroke="#DC2626" strokeWidth="2.8" strokeDasharray="6 3" />
          <text x="24" y="27.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#B91C1C" fontFamily="JetBrains Mono, monospace">
            SPERRE
          </text>
        </svg>
      );

    case 'VERST':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#0284C7" stroke="#0F172A" strokeWidth="2.4" />
          <polygon points="18,14 35,24 18,34" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.6" strokeLinejoin="round" />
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

    case 'GRTW': {
      const displayCode = extractSymbolBadgeText(badgeText, 'GRTW');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M3 12 C14 8, 34 8, 45 12 L45 34 L3 34 Z"
            fill="#FFFFFF"
            stroke="#DC2626"
            strokeWidth="2.5"
          />
          <rect x="3" y="29" width="42" height="5" fill="#DC2626" />
          <circle cx="11" cy="39" r="3.2" fill="#0F172A" />
          <circle cx="24" cy="39" r="3.2" fill="#0F172A" />
          <circle cx="37" cy="39" r="3.2" fill="#0F172A" />
          <text
            x="24"
            y="24.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="900"
            fill="#DC2626"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'GW_SAN': {
      const displayCode = extractSymbolBadgeText(badgeText, 'GW-San');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#FFFFFF"
            stroke="#EA580C"
            strokeWidth="2.6"
          />
          <path d="M11.5 18v10M7.5 23h8" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="square" />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="29.5"
            y="26.5"
            textAnchor="middle"
            fontSize={Math.min(7.8, getFittedFontSize(displayCode))}
            fontWeight="900"
            fill="#0F172A"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'KTW_B': {
      const displayCode = extractSymbolBadgeText(badgeText, 'KTW-B');
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill="#FFF7ED"
            stroke="#EA580C"
            strokeWidth="2.5"
          />
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fontSize={getFittedFontSize(displayCode)}
            fontWeight="900"
            fill="#C2410C"
            fontFamily="JetBrains Mono, monospace"
          >
            {displayCode}
          </text>
        </svg>
      );
    }

    case 'MTF_FUE':
    case 'MTF_BEH':
    case 'MTF_TRANS':
    case 'MTF_DEKON':
    case 'MTF_LOG': {
      const mtfMap: Record<
        string,
        { body: string; band: string; text: string; fallback: string; showCross?: boolean }
      > = {
        MTF_FUE: {
          body: '#FEF08A',
          band: '#1D4ED8',
          text: '#0F172A',
          fallback: 'MTF Fü',
        },
        MTF_BEH: {
          body: '#FFFFFF',
          band: '#1D4ED8',
          text: '#0F172A',
          fallback: 'MTF Beh',
          showCross: true,
        },
        MTF_TRANS: {
          body: '#EFF6FF',
          band: '#1D4ED8',
          text: '#1E3A8A',
          fallback: 'KTW-B',
          showCross: true,
        },
        MTF_DEKON: {
          body: '#FFEDD5',
          band: '#1D4ED8',
          text: '#9A3412',
          fallback: 'Dek-V',
        },
        MTF_LOG: {
          body: '#F1F5F9',
          band: '#1D4ED8',
          text: '#0F172A',
          fallback: 'MTF Log',
        },
      };
      const cfg = mtfMap[symbolType];
      const displayCode = extractSymbolBadgeText(badgeText, cfg.fallback);
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path
            d="M4 13 C14 9, 34 9, 44 13 L44 34 L4 34 Z"
            fill={cfg.body}
            stroke={cfg.band}
            strokeWidth="2.5"
          />
          <rect x="5" y="13" width="38" height="5.5" fill={cfg.band} />
          <text
            x="24"
            y="17.5"
            textAnchor="middle"
            fontSize="5.4"
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="JetBrains Mono, monospace"
          >
            MTF · BUND
          </text>
          {cfg.showCross && (
            <path d="M10.5 22v8M7.5 26h6" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="square" />
          )}
          <circle cx="13" cy="39" r="3.5" fill="#0F172A" />
          <circle cx="35" cy="39" r="3.5" fill="#0F172A" />
          <text
            x={cfg.showCross ? '28.5' : '24'}
            y="29.5"
            textAnchor="middle"
            fontSize={Math.min(cfg.showCross ? 7.4 : 8.4, getFittedFontSize(displayCode))}
            fontWeight="900"
            fill={cfg.text}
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

    // Gebäude & Objekte (Symbolbilder)
    case 'WOHNHAUS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="10" y="21" width="28" height="21" rx="1.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.2" />
          <polygon points="5,23 24,7 43,23" fill="#DC2626" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="31" y="10" width="5" height="9" fill="#991B1B" stroke="#0F172A" strokeWidth="1.8" />
          <rect x="20" y="30" width="8" height="12" rx="1" fill="#92400E" stroke="#0F172A" strokeWidth="1.6" />
          <rect x="13" y="25" width="5" height="5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
          <rect x="30" y="25" width="5" height="5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
        </svg>
      );

    case 'MEHRFAMILIENHAUS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="7" y="9" width="34" height="34" rx="2" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="7" y="9" width="34" height="5" fill="#475569" stroke="#0F172A" strokeWidth="1.8" />
          <rect x="11" y="17" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="21.5" y="17" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="32" y="17" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="11" y="25" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="21.5" y="25" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="32" y="25" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="11" y="33" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="32" y="33" width="5" height="4.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="20.5" y="33" width="7" height="10" fill="#64748B" stroke="#0F172A" strokeWidth="1.5" />
        </svg>
      );

    case 'HOCHHAUS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <line x1="24" y1="3" x2="24" y2="9" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="12" y="8" width="24" height="35" rx="1.5" fill="#CBD5E1" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="6" y="23" width="6" height="20" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <rect x="36" y="19" width="6" height="24" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <rect x="16" y="12" width="4" height="3.5" fill="#0369A1" />
          <rect x="22" y="12" width="4" height="3.5" fill="#0369A1" />
          <rect x="28" y="12" width="4" height="3.5" fill="#0369A1" />
          <rect x="16" y="18.5" width="4" height="3.5" fill="#0369A1" />
          <rect x="22" y="18.5" width="4" height="3.5" fill="#0369A1" />
          <rect x="28" y="18.5" width="4" height="3.5" fill="#0369A1" />
          <rect x="16" y="25" width="4" height="3.5" fill="#0369A1" />
          <rect x="22" y="25" width="4" height="3.5" fill="#0369A1" />
          <rect x="28" y="25" width="4" height="3.5" fill="#0369A1" />
          <rect x="16" y="31.5" width="4" height="3.5" fill="#0369A1" />
          <rect x="28" y="31.5" width="4" height="3.5" fill="#0369A1" />
          <rect x="21" y="35" width="6" height="8" fill="#1E293B" />
        </svg>
      );

    case 'INDUSTRIEHALLE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="34" y="6" width="5.5" height="17" fill="#64748B" stroke="#0F172A" strokeWidth="2" />
          <polygon
            points="5,23 15,15 15,23 25,15 25,23 35,15 43,23 43,42 5,42"
            fill="#CBD5E1"
            stroke="#0F172A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="10" y="29" width="14" height="13" fill="#475569" stroke="#0F172A" strokeWidth="1.8" />
          <line x1="10" y1="33" x2="24" y2="33" stroke="#CBD5E1" strokeWidth="1.3" />
          <line x1="10" y1="37" x2="24" y2="37" stroke="#CBD5E1" strokeWidth="1.3" />
          <rect x="28" y="27" width="10" height="5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.5" />
        </svg>
      );

    case 'SCHEUNE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon
            points="6,24 12,13 24,7 36,13 42,24 40,24 40,42 8,42 8,24"
            fill="#B45309"
            stroke="#0F172A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="15" y="25" width="18" height="17" fill="#FDE68A" stroke="#0F172A" strokeWidth="1.8" />
          <line x1="15" y1="25" x2="33" y2="42" stroke="#78350F" strokeWidth="1.8" />
          <line x1="33" y1="25" x2="15" y2="42" stroke="#78350F" strokeWidth="1.8" />
          <rect x="20" y="15" width="8" height="6" fill="#1E293B" stroke="#F8FAFC" strokeWidth="1.2" />
        </svg>
      );

    case 'SCHULE_KITA':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="20" width="36" height="22" rx="1.5" fill="#FEF3C7" stroke="#0F172A" strokeWidth="2.2" />
          <polygon points="14,20 24,10 34,20" fill="#2563EB" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="16.5" r="2.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" />
          <rect x="20" y="30" width="8" height="12" fill="#1D4ED8" stroke="#0F172A" strokeWidth="1.6" />
          <rect x="10" y="25" width="6" height="5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
          <rect x="32" y="25" width="6" height="5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
          <line x1="24" y1="10" x2="24" y2="4" stroke="#0F172A" strokeWidth="2" />
          <polygon points="24,4 32,6.5 24,9" fill="#EF4444" stroke="#0F172A" strokeWidth="1" />
        </svg>
      );

    case 'KRANKENHAUS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="7" y="10" width="34" height="32" rx="2.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.3" />
          <rect x="21" y="15" width="6" height="16" fill="#DC2626" />
          <rect x="16" y="20" width="16" height="6" fill="#DC2626" />
          <rect x="19" y="34" width="10" height="8" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.6" />
        </svg>
      );

    case 'TANKSTELLE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="8" width="36" height="7" rx="1.5" fill="#DC2626" stroke="#0F172A" strokeWidth="2" />
          <rect x="13" y="19" width="16" height="23" rx="2" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="16" y="22" width="10" height="7" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
          <path d="M29 24 H35 V36 C35 38.5, 39 38.5, 39 36 V22 L35 18" fill="none" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="10" y="40" width="22" height="3.5" fill="#475569" stroke="#0F172A" strokeWidth="1.5" />
        </svg>
      );

    case 'BIOGAS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <path d="M7 24 C7 12, 33 12, 33 24 Z" fill="#16A34A" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="7" y="24" width="26" height="17" fill="#94A3B8" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="33" y="17" width="9" height="24" rx="1.5" fill="#CBD5E1" stroke="#0F172A" strokeWidth="2" />
          <text x="20" y="36" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
            GAS
          </text>
        </svg>
      );

    case 'WALD_FLAECHE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <ellipse cx="24" cy="40" rx="19" ry="4" fill="#15803D" stroke="#0F172A" strokeWidth="1.6" />
          <polygon points="15,12 23,28 7,28" fill="#16A34A" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="15,20 24,35 6,35" fill="#15803D" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <rect x="13" y="35" width="4" height="5" fill="#78350F" />
          <polygon points="32,8 41,25 23,25" fill="#22C55E" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="32,17 42,34 22,34" fill="#16A34A" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <rect x="30" y="34" width="4" height="6" fill="#78350F" />
        </svg>
      );

    // Zivile Fahrzeuge (Symbolbilder, drehbar)
    case 'PKW':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <path
              d="M7 28 L10 18 C11 15.5, 14 14, 18 14 H30 C34 14, 37 15.5, 38 18 L41 28 V35 H7 Z"
              fill="#3B82F6"
              stroke="#0F172A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon points="13,24 15.5,17 32.5,17 35,24" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.6" />
            <circle cx="15" cy="36" r="4.2" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="33" cy="36" r="4.2" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.8" />
            <rect x="38" y="27" width="3" height="3.5" fill="#FEF08A" />
          </g>
        </svg>
      );

    case 'PKW_E':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <path
              d="M7 28 L10 18 C11 15.5, 14 14, 18 14 H30 C34 14, 37 15.5, 38 18 L41 28 V35 H7 Z"
              fill="#10B981"
              stroke="#0F172A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon points="13,24 15.5,17 32.5,17 35,24" fill="#D1FAE5" stroke="#0F172A" strokeWidth="1.5" />
            <circle cx="15" cy="36" r="4.2" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="33" cy="36" r="4.2" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.8" />
            <circle cx="35" cy="13" r="8" fill="#FACC15" stroke="#0F172A" strokeWidth="1.8" />
            <polygon points="36,7 31.5,14 35,14 33.5,19 38.5,12 35,12" fill="#0F172A" />
          </g>
        </svg>
      );

    case 'LKW':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="4" y="13" width="27" height="21" rx="1.5" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2.2" />
            <path d="M31 18 H40 L44 24 V34 H31 Z" fill="#2563EB" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="34,20 39.5,20 41.5,24.5 34,24.5" fill="#BAE6FD" stroke="#0F172A" strokeWidth="1.3" />
            <circle cx="12" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="22" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="37" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
        </svg>
      );

    case 'GEFAHRGUT_LKW':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="4" y="14" width="27" height="17" rx="7" fill="#CBD5E1" stroke="#0F172A" strokeWidth="2.2" />
            <rect x="11" y="18" width="13" height="9" fill="#F97316" stroke="#0F172A" strokeWidth="1.6" />
            <line x1="11" y1="22.5" x2="24" y2="22.5" stroke="#0F172A" strokeWidth="1.4" />
            <path d="M31 19 H40 L44 25 V34 H31 Z" fill="#DC2626" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="34,21 39,21 41,25 34,25" fill="#FEF08A" stroke="#0F172A" strokeWidth="1.2" />
            <rect x="5" y="31" width="26" height="3" fill="#475569" />
            <circle cx="12" cy="36" r="3.8" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="22" cy="36" r="3.8" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="37" cy="36" r="3.8" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
        </svg>
      );

    case 'BUS':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="5" y="13" width="38" height="21" rx="3.5" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.2" />
            <rect x="8" y="17" width="7" height="7" rx="1" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.3" />
            <rect x="17" y="17" width="7" height="7" rx="1" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.3" />
            <rect x="26" y="17" width="7" height="7" rx="1" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.3" />
            <rect x="35" y="17" width="5.5" height="9" rx="1" fill="#BAE6FD" stroke="#0F172A" strokeWidth="1.3" />
            <circle cx="14" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="34" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
        </svg>
      );

    case 'TRANSPORTER':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <path
              d="M6 15 H31 L39 22 L42 25 V35 H6 Z"
              fill="#F8FAFC"
              stroke="#0F172A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon points="29,18 35.5,24 29,24" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
            <line x1="25" y1="15" x2="25" y2="35" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="15" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="34" cy="36" r="4" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
        </svg>
      );

    case 'TRAKTOR':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="11" y="11" width="14" height="14" rx="1.5" fill="#16A34A" stroke="#0F172A" strokeWidth="2" />
            <rect x="14" y="14" width="8" height="7" fill="#BAE6FD" stroke="#0F172A" strokeWidth="1.3" />
            <rect x="25" y="20" width="15" height="10" rx="1.5" fill="#15803D" stroke="#0F172A" strokeWidth="2" />
            <line x1="34" y1="20" x2="34" y2="11" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="16" cy="33" r="7.5" fill="#1E293B" stroke="#FACC15" strokeWidth="2.2" />
            <circle cx="16" cy="33" r="2.5" fill="#FACC15" />
            <circle cx="36" cy="35" r="4.5" fill="#1E293B" stroke="#FACC15" strokeWidth="1.8" />
          </g>
        </svg>
      );

    case 'MOTORRAD':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <circle cx="12" cy="33" r="6.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="36" cy="33" r="6.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M12 33 L21 22 H30 L36 33 M27 16 L32 16 L36 33 M16 25 L26 25" fill="none" stroke="#EF4444" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="20" y="19" width="9" height="4.5" rx="2" fill="#0F172A" />
          </g>
        </svg>
      );

    case 'ZUG_BAHN':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="11" y="7" width="26" height="28" rx="5" fill="#DC2626" stroke="#0F172A" strokeWidth="2.2" />
            <rect x="15" y="12" width="18" height="10" rx="2" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.6" />
            <circle cx="17" cy="29" r="2.5" fill="#FEF08A" stroke="#0F172A" strokeWidth="1.2" />
            <circle cx="31" cy="29" r="2.5" fill="#FEF08A" stroke="#0F172A" strokeWidth="1.2" />
            <line x1="15" y1="35" x2="10" y2="43" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="33" y1="35" x2="38" y2="43" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="11" y1="40" x2="37" y2="40" stroke="#475569" strokeWidth="2.4" />
          </g>
        </svg>
      );

    // Infrastruktur & Anlagen (Symbolbilder)
    case 'STRASSE_A20':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="4" y="12" width="40" height="24" rx="2" fill="#334155" stroke="#0F172A" strokeWidth="2.2" />
            <line x1="4" y1="15.5" x2="44" y2="15.5" stroke="#FFFFFF" strokeWidth="1.5" />
            <line x1="4" y1="32.5" x2="44" y2="32.5" stroke="#FFFFFF" strokeWidth="1.5" />
            <line x1="7" y1="24" x2="41" y2="24" stroke="#FACC15" strokeWidth="2.2" strokeDasharray="6 4" />
          </g>
        </svg>
      );

    case 'BRUECKE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="4" y="17" width="40" height="6" fill="#64748B" stroke="#0F172A" strokeWidth="2" />
            <path d="M8 23 V37 H14 V31 C14 25, 34 25, 34 31 V37 H40 V23 Z" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
            <line x1="6" y1="13" x2="42" y2="13" stroke="#0F172A" strokeWidth="2" />
            <line x1="10" y1="13" x2="10" y2="17" stroke="#0F172A" strokeWidth="2" />
            <line x1="24" y1="13" x2="24" y2="17" stroke="#0F172A" strokeWidth="2" />
            <line x1="38" y1="13" x2="38" y2="17" stroke="#0F172A" strokeWidth="2" />
          </g>
        </svg>
      );

    case 'BAHNSTRECKE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="4" y="15" width="40" height="18" rx="2" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.8" />
            <line x1="4" y1="19.5" x2="44" y2="19.5" stroke="#0F172A" strokeWidth="2.4" />
            <line x1="4" y1="28.5" x2="44" y2="28.5" stroke="#0F172A" strokeWidth="2.4" />
            <line x1="10" y1="16.5" x2="10" y2="31.5" stroke="#475569" strokeWidth="2.2" />
            <line x1="19" y1="16.5" x2="19" y2="31.5" stroke="#475569" strokeWidth="2.2" />
            <line x1="29" y1="16.5" x2="29" y2="31.5" stroke="#475569" strokeWidth="2.2" />
            <line x1="38" y1="16.5" x2="38" y2="31.5" stroke="#475569" strokeWidth="2.2" />
            <line x1="17" y1="8" x2="31" y2="20" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="31" y1="8" x2="17" y2="20" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'STROM_TRAFO':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,40 5,40" fill="#FACC15" stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="26,15 17,28 24,28 21,37 31,24 24,24" fill="#0F172A" />
        </svg>
      );

    case 'GASLEITUNG':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <rect x="4" y="25" width="40" height="10" rx="2" fill="#FACC15" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="19" y="22" width="10" height="16" rx="1.5" fill="#EAB308" stroke="#0F172A" strokeWidth="2" />
          <line x1="24" y1="22" x2="24" y2="12" stroke="#0F172A" strokeWidth="3" />
          <ellipse cx="24" cy="11" rx="9" ry="3.5" fill="#DC2626" stroke="#0F172A" strokeWidth="2" />
        </svg>
      );

    case 'WINDKRAFT':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="#EFF6FF" stroke="#0F172A" strokeWidth="2" />
          <line x1="24" y1="22" x2="24" y2="42" stroke="#475569" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="18" y1="42" x2="30" y2="42" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="24" y1="22" x2="24" y2="7" stroke="#0284C7" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="24" y1="22" x2="37" y2="29" stroke="#0284C7" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="24" y1="22" x2="11" y2="29" stroke="#0284C7" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="24" cy="22" r="3" fill="#0F172A" />
        </svg>
      );

    case 'PV_ANLAGE':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="38" cy="10" r="5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.6" />
          <polygon points="10,16 38,16 43,36 5,36" fill="#1D4ED8" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="8" y1="26" x2="40" y2="26" stroke="#93C5FD" strokeWidth="1.6" />
          <line x1="19" y1="16" x2="17" y2="36" stroke="#93C5FD" strokeWidth="1.6" />
          <line x1="29" y1="16" x2="31" y2="36" stroke="#93C5FD" strokeWidth="1.6" />
          <line x1="24" y1="36" x2="24" y2="42" stroke="#0F172A" strokeWidth="2.6" />
          <line x1="17" y1="42" x2="31" y2="42" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'GEWAESSER':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <g transform={rotTransform}>
            <rect x="4" y="13" width="40" height="22" rx="5" fill="#0284C7" stroke="#0F172A" strokeWidth="2.2" />
            <path d="M8 21 Q13 17 18 21 T28 21 T38 21" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M10 28 Q15 24 20 28 T30 28 T40 28" fill="none" stroke="#BAE6FD" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'HUBSCHRAUBER_LP':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="19" fill="none" stroke="#0F172A" strokeWidth="1.6" />
          <circle cx="24" cy="24" r="14" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="4 3" />
          <text x="24" y="30" textAnchor="middle" fontSize="17" fontWeight="900" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">
            H
          </text>
        </svg>
      );

    case 'PERSON_VERMISST':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.4" />
          <circle cx="24" cy="14.5" r="4.2" fill="#0F172A" />
          <path d="M16 25 C16 21, 32 21, 32 25 L30 37 H26 V30 H22 V37 H18 Z" fill="#0F172A" />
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
