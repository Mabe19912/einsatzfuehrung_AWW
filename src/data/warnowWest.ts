import {
  BrigadeDefinition,
  DrawingColor,
  FmsStatus,
  IncidentStatus,
  MapHotspot,
  SurroundingStation,
  UserRole,
  VehicleTypeGroup,
} from '../types';

export const APP_BRAND_NAME = 'Einsatzführung Online';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'u9820363784@gmail.com';
export const DESIGNATED_ADMIN_NAME = 'Martin Behrens';
export const DESIGNATED_ADMIN_BRIGADE_ID = 'staebelow' as const;
export const DESIGNATED_ADMIN_USERNAMES = [
  'martin.behrens',
  'm.behrens',
  'martinbehrens',
  'mbehrens',
];

export const DESIGNATED_BASTI_NAME = 'Basti Kohse';
export const DESIGNATED_BASTI_BRIGADE_ID = 'ziesendorf' as const;
export const DESIGNATED_BASTI_USERNAMES = ['basti_kohse', 'basti.kohse', 'bastikohse'];
export const DESIGNATED_BASTI_AUTH_EMAIL = 'basti_kohse@amt-warnow-west.einsatzfuehrung.local';
// SHA-256 digest for initial Basti_Kohse admin account provisioning (no plaintext secret stored)
export const DESIGNATED_BASTI_PASS_SHA256 =
  'd4f408288dd11949edacfacdd83c198dea49a299d9a9421eb0f78f082a81cb3e';

export function isDesignatedMartinBehrens(displayName?: string, username?: string): boolean {
  const cleanName = (displayName || '').trim().toLowerCase();
  const cleanUser = (username || '').trim().toLowerCase();
  return cleanName === 'martin behrens' || DESIGNATED_ADMIN_USERNAMES.includes(cleanUser);
}

export function isDesignatedBastiKohse(displayName?: string, username?: string): boolean {
  const cleanName = (displayName || '').trim().toLowerCase();
  const cleanUser = (username || '').trim().toLowerCase();
  return cleanName === 'basti kohse' || DESIGNATED_BASTI_USERNAMES.includes(cleanUser);
}

export function isDesignatedPlatformAdmin(displayName?: string, username?: string): boolean {
  return (
    isDesignatedMartinBehrens(displayName, username) ||
    isDesignatedBastiKohse(displayName, username)
  );
}

export const DRAWING_COLORS: { hex: DrawingColor; label: string; hint: string }[] = [
  { hex: '#ef4444', label: 'Rot', hint: 'Brand / Gefahr / Angriff' },
  { hex: '#3b82f6', label: 'Blau', hint: 'Wasser / Schlauchleitung' },
  { hex: '#facc15', label: 'Gelb', hint: 'Führung / Abschnitt' },
  { hex: '#22c55e', label: 'Grün', hint: 'Rettungsweg / Frei' },
  { hex: '#f97316', label: 'Orange', hint: 'Absperrung / ABC' },
  { hex: '#0f172a', label: 'Schwarz', hint: 'Skizze / Weißes Blatt' },
  { hex: '#ffffff', label: 'Weiß', hint: 'Kontrast / Satellit' },
];

// Amtlich geprüfte Adressen & OSM-verifizierte Gebäudekoordinaten aller 7 Ortsfeuerwehren im Amt Warnow-West
export const BRIGADES: BrigadeDefinition[] = [
  {
    id: 'amt',
    name: 'Amtswehrführung Warnow-West',
    shortName: 'Amt Warnow-West',
    municipality: 'Amt Warnow-West (Kritzmow)',
    districts: ['Alle 7 amtsangehörigen Gemeinden'],
    radioPrefix: 'Florian Rostock 11',
    stationAddress: 'Schulweg 1a, 18198 Kritzmow',
    lat: 54.055639,
    lng: 12.052418,
    keyRisks: ['BAB A20', 'B103 Schnellstraße', 'Warnow-Niederung', 'Ostsee-Park Sievershagen'],
  },
  {
    id: 'kritzmow',
    name: 'FF Kritzmow',
    shortName: 'Kritzmow',
    municipality: 'Kritzmow',
    districts: ['Kritzmow', 'Klein Schwaß', 'Groß Schwaß', 'Klein Stove', 'Groß Stove'],
    radioPrefix: 'Florian Rostock 11',
    stationAddress: 'Satower Straße 57a, 18198 Kritzmow',
    lat: 54.049600,
    lng: 12.050059,
    keyRisks: ['B103 Zubringer', 'A20 AS Rostock-West', 'Gewerbegebiet Kritzmow', 'Amtssitz'],
  },
  {
    id: 'elmenhorst',
    name: 'FF Elmenhorst/Lichtenhagen',
    shortName: 'Elmenhorst/Lichtenh.',
    municipality: 'Elmenhorst/Lichtenhagen',
    districts: ['Elmenhorst', 'Lichtenhagen Dorf'],
    radioPrefix: 'Florian Rostock 12',
    stationAddress: 'Gewerbehof 1, 18107 Elmenhorst/Lichtenhagen',
    lat: 54.154471,
    lng: 12.018999,
    keyRisks: ['B103 Richtung Warnemünde', 'L12 Küstenstraße', 'Stoltera / Küstenwald', 'Urlaubsverkehr'],
  },
  {
    id: 'lambrechtshagen',
    name: 'FF Lambrechtshagen',
    shortName: 'Lambrechtshagen',
    municipality: 'Lambrechtshagen',
    districts: ['Lambrechtshagen', 'Sievershagen', 'Allershagen', 'Mönkweden', 'Vorweden'],
    radioPrefix: 'Florian Rostock 13',
    stationAddress: 'Allershäger Straße 1a, 18069 Lambrechtshagen',
    lat: 54.102929,
    lng: 12.018351,
    keyRisks: ['Ostsee-Park Sievershagen (BMA/Großobjekt)', 'L10', 'Nähe B103 & A20'],
  },
  {
    id: 'papendorf',
    name: 'FF Papendorf',
    shortName: 'Papendorf',
    municipality: 'Papendorf',
    districts: ['Papendorf', 'Sildemow', 'Niendorf', 'Gragetopshof', 'Groß Stove'],
    radioPrefix: 'Florian Rostock 14',
    stationAddress: 'Erbsenkamp 5, 18059 Papendorf',
    lat: 54.043120,
    lng: 12.122930,
    keyRisks: ['BAB A20 AS Rostock-Süd', 'Warnow-Fluss / Wasserrettung', 'Bahnstrecke Rostock–Güstrow'],
  },
  {
    id: 'poelchow',
    name: 'FF Pölchow',
    shortName: 'Pölchow',
    municipality: 'Pölchow',
    districts: ['Pölchow', 'Huckstorf', 'Wahrstorf'],
    radioPrefix: 'Florian Rostock 15',
    stationAddress: 'Huckstorfer Straße 14, 18059 Pölchow (OT Wahrstorf)',
    lat: 54.003664,
    lng: 12.095133,
    keyRisks: ['Warnow-Ufer & Entnahmestellen', 'DB-Bahnstrecke', 'Landwirtschaft & Biogas'],
  },
  {
    id: 'staebelow',
    name: 'FF Stäbelow',
    shortName: 'Stäbelow',
    municipality: 'Stäbelow',
    districts: ['Stäbelow', 'Bliesekow', 'Wilsen'],
    radioPrefix: 'Florian Rostock 16',
    stationAddress: 'Schulweg 4, 18198 Stäbelow',
    lat: 54.039424,
    lng: 12.023699,
    keyRisks: ['L10 Verbindung', 'Windenergieanlagen', 'A20-Abschnitt West', 'Flächenbrände'],
  },
  {
    id: 'ziesendorf',
    name: 'FF Ziesendorf',
    shortName: 'Ziesendorf',
    municipality: 'Ziesendorf',
    districts: ['Ziesendorf', 'Buchholz', 'Fahrenholz', 'Nienhusen', 'Schlage'],
    radioPrefix: 'Florian Rostock 17',
    stationAddress: 'Dorfplatz 5b, 18059 Ziesendorf',
    lat: 53.994574,
    lng: 12.040505,
    keyRisks: ['BAB A20 Abschnitt Südwest', 'L13', 'Wald- & Vegetationsbrände', 'Löschwasser-Pendelverkehr'],
  },
];

export const LOCAL_BRIGADES = BRIGADES.filter((b) => b.id !== 'amt');

// Zusätzlicher Ortsteil-Standort im Amt Warnow-West (Gemeinde Kritzmow, ebenfalls Blau)
export const AMT_ADDITIONAL_STATIONS: {
  id: string;
  name: string;
  shortName: string;
  parentBrigadeId: 'kritzmow';
  stationAddress: string;
  radioPrefix: string;
  lat: number;
  lng: number;
  keyRisks: string[];
}[] = [
  {
    id: 'kritzmow_klein_schwass',
    name: 'FF Kritzmow (OT Klein Schwaß)',
    shortName: 'Klein Schwaß',
    parentBrigadeId: 'kritzmow',
    stationAddress: 'Wilsener Straße 2, 18198 Kritzmow (OT Klein Schwaß)',
    radioPrefix: 'Florian Rostock 11',
    lat: 54.075495,
    lng: 12.033601,
    keyRisks: ['B103 Zubringer', 'L10', 'Ortsteile Groß & Klein Schwaß'],
  },
];

// Alle weiteren Feuerwehren im 15-km-Umkreis um das Amt Warnow-West (farblich in Rot auf der Lagekarte)
export const SURROUNDING_FIRE_STATIONS: SurroundingStation[] = [
  {
    id: 'ext_admannshagen_bargeshagen',
    name: 'FF Admannshagen-Bargeshagen',
    shortName: 'Bargeshagen',
    address: 'Admannshäger Damm 10, 18211 Admannshagen-Bargeshagen',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 2.1,
    lat: 54.115319,
    lng: 11.993449,
  },
  {
    id: 'ext_rostock_bf_wache2',
    name: 'Berufsfeuerwehr Rostock – Feuerwache 2',
    shortName: 'BF Rostock W2',
    address: 'Ostseeallee 44, 18107 Rostock (Lütten Klein)',
    municipality: 'Hanse- und Universitätsstadt Rostock',
    stationType: 'BF',
    distanceKm: 2.3,
    lat: 54.138525,
    lng: 12.042673,
  },
  {
    id: 'ext_benitz',
    name: 'FF Benitz',
    shortName: 'Benitz',
    address: 'Dorfstraße 1, 18258 Benitz',
    municipality: 'Amt Schwaan',
    stationType: 'FF',
    distanceKm: 3.2,
    lat: 53.974803,
    lng: 12.101479,
  },
  {
    id: 'ext_boelkow',
    name: 'FF Bölkow',
    shortName: 'Bölkow',
    address: 'Ahornallee 11, 18239 Satow (OT Bölkow)',
    municipality: 'Gemeinde Satow',
    stationType: 'FF',
    distanceKm: 3.5,
    lat: 54.008466,
    lng: 11.992456,
  },
  {
    id: 'ext_bartenshagen_parkentin',
    name: 'FF Bartenshagen-Parkentin',
    shortName: 'Parkentin',
    address: 'Doberaner Straße, 18209 Bartenshagen-Parkentin',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 3.9,
    lat: 54.079421,
    lng: 11.973635,
  },
  {
    id: 'ext_rostock_bf_wache1',
    name: 'Berufsfeuerwehr Rostock – Feuer- und Rettungswache 1',
    shortName: 'BF Rostock W1',
    address: 'Erich-Schlesinger-Straße 24, 18059 Rostock (Südstadt)',
    municipality: 'Hanse- und Universitätsstadt Rostock',
    stationType: 'BF',
    distanceKm: 3.9,
    lat: 54.078255,
    lng: 12.117206,
  },
  {
    id: 'ext_nienhagen',
    name: 'FF Nienhagen',
    shortName: 'Nienhagen',
    address: 'Kliffstraße 5, 18211 Ostseebad Nienhagen',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 4.0,
    lat: 54.161235,
    lng: 11.958465,
  },
  {
    id: 'ext_gross_grenz',
    name: 'FF Groß Grenz (Bröbberow)',
    shortName: 'Groß Grenz',
    address: 'Klein Grenzer Chaussee 1a, 18258 Bröbberow',
    municipality: 'Amt Schwaan',
    stationType: 'FF',
    distanceKm: 4.1,
    lat: 53.958043,
    lng: 12.046715,
  },
  {
    id: 'ext_kessin',
    name: 'FF Kessin',
    shortName: 'Kessin',
    address: 'Neubrandenburger Straße 40b, 18196 Dummerstorf (OT Kessin)',
    municipality: 'Gemeinde Dummerstorf',
    stationType: 'FF',
    distanceKm: 4.2,
    lat: 54.061267,
    lng: 12.180107,
  },
  {
    id: 'ext_rostock_warnemuende',
    name: 'FF Rostock-Warnemünde',
    shortName: 'Warnemünde',
    address: 'Wiesenweg 11b, 18119 Rostock (Warnemünde)',
    municipality: 'Hanse- und Universitätsstadt Rostock',
    stationType: 'FF',
    distanceKm: 4.3,
    lat: 54.173256,
    lng: 12.076763,
  },
  {
    id: 'ext_rostock_gross_klein',
    name: 'FF Rostock-Groß Klein',
    shortName: 'Groß Klein',
    address: 'Warnowenn 1, 18109 Rostock (Groß Klein)',
    municipality: 'Hanse- und Universitätsstadt Rostock',
    stationType: 'FF',
    distanceKm: 4.8,
    lat: 54.154449,
    lng: 12.092247,
  },
  {
    id: 'ext_hanstorf',
    name: 'FF Hanstorf',
    shortName: 'Hanstorf',
    address: 'An der Feuerwehr, 18239 Satow (OT Hanstorf)',
    municipality: 'Gemeinde Satow',
    stationType: 'FF',
    distanceKm: 4.9,
    lat: 54.043122,
    lng: 11.949216,
  },
  {
    id: 'ext_boergerende_rethwisch',
    name: 'FF Börgerende-Rethwisch',
    shortName: 'Börgerende-Rethw.',
    address: 'Doberaner Straße, 18211 Börgerende-Rethwisch',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 5.7,
    lat: 54.139610,
    lng: 11.935292,
  },
  {
    id: 'ext_kavelstorf',
    name: 'FF Kavelstorf',
    shortName: 'Kavelstorf',
    address: 'Kreuzweg, 18196 Dummerstorf (OT Kavelstorf)',
    municipality: 'Gemeinde Dummerstorf',
    stationType: 'FF',
    distanceKm: 6.0,
    lat: 54.008714,
    lng: 12.194257,
  },
  {
    id: 'ext_schwaan',
    name: 'FF Schwaan',
    shortName: 'Schwaan',
    address: 'Rostocker Straße 106a, 18258 Schwaan',
    municipality: 'Amt Schwaan',
    stationType: 'FF',
    distanceKm: 6.2,
    lat: 53.948356,
    lng: 12.104740,
  },
  {
    id: 'ext_rostock_gehlsdorf',
    name: 'FF Rostock-Gehlsdorf',
    shortName: 'Gehlsdorf',
    address: 'Drostenstraße 1c, 18147 Rostock (Gehlsdorf)',
    municipality: 'Hanse- und Universitätsstadt Rostock',
    stationType: 'FF',
    distanceKm: 6.5,
    lat: 54.103225,
    lng: 12.117447,
  },
  {
    id: 'ext_heiligenhagen',
    name: 'FF Heiligenhagen',
    shortName: 'Heiligenhagen',
    address: 'Heiligenhäger Straße, 18239 Satow (OT Heiligenhagen)',
    municipality: 'Gemeinde Satow',
    stationType: 'FF',
    distanceKm: 6.8,
    lat: 54.007926,
    lng: 11.934561,
  },
  {
    id: 'ext_bad_doberan',
    name: 'FF Bad Doberan',
    shortName: 'Bad Doberan',
    address: 'Thünenhof 2, 18209 Bad Doberan',
    municipality: 'Stadt Bad Doberan',
    stationType: 'FF',
    distanceKm: 6.8,
    lat: 54.112709,
    lng: 11.915172,
  },
  {
    id: 'ext_reinshagen',
    name: 'FF Reinshagen',
    shortName: 'Reinshagen',
    address: 'Dorfstraße, 18239 Satow (OT Reinshagen)',
    municipality: 'Gemeinde Satow',
    stationType: 'FF',
    distanceKm: 7.1,
    lat: 54.029727,
    lng: 11.916448,
  },
  {
    id: 'ext_wiendorf',
    name: 'FF Wiendorf',
    shortName: 'Wiendorf',
    address: 'Hauptstraße 58, 18258 Wiendorf (OT Niendorf)',
    municipality: 'Amt Schwaan',
    stationType: 'FF',
    distanceKm: 7.2,
    lat: 53.948285,
    lng: 12.151753,
  },
  {
    id: 'ext_hohenfelde',
    name: 'FF Hohenfelde',
    shortName: 'Hohenfelde',
    address: 'Schwaaner Chaussee 5a, 18209 Hohenfelde',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 7.4,
    lat: 54.082298,
    lng: 11.910784,
  },
  {
    id: 'ext_dummerstorf',
    name: 'FF Dummerstorf',
    shortName: 'Dummerstorf',
    address: 'Schmiedeweg 4b, 18196 Dummerstorf',
    municipality: 'Gemeinde Dummerstorf',
    stationType: 'FF',
    distanceKm: 7.4,
    lat: 54.016590,
    lng: 12.227061,
  },
  {
    id: 'ext_rostock_bf_wache3',
    name: 'Berufsfeuerwehr Rostock – Feuer- und Rettungswache 3',
    shortName: 'BF Rostock W3',
    address: 'Dierkower Allee 1, 18146 Rostock (Dierkow)',
    municipality: 'Hanse- und Universitätsstadt Rostock',
    stationType: 'BF',
    distanceKm: 8.2,
    lat: 54.112378,
    lng: 12.166947,
  },
  {
    id: 'ext_retschow',
    name: 'FF Retschow',
    shortName: 'Retschow',
    address: 'Büdnerreihe 1a, 18211 Retschow',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 9.7,
    lat: 54.047666,
    lng: 11.876553,
  },
  {
    id: 'ext_bentwisch',
    name: 'FF Bentwisch',
    shortName: 'Bentwisch',
    address: 'Goorstorfer Straße 1, 18182 Bentwisch',
    municipality: 'Amt Rostocker Heide',
    stationType: 'FF',
    distanceKm: 9.8,
    lat: 54.116074,
    lng: 12.205843,
  },
  {
    id: 'ext_broderstorf',
    name: 'FF Broderstorf',
    shortName: 'Broderstorf',
    address: 'Poststraße 14, 18184 Broderstorf',
    municipality: 'Amt Carbäk',
    stationType: 'FF',
    distanceKm: 9.8,
    lat: 54.081823,
    lng: 12.257971,
  },
  {
    id: 'ext_satow',
    name: 'FF Satow',
    shortName: 'Satow',
    address: 'Am Eickboom 2, 18239 Satow',
    municipality: 'Gemeinde Satow',
    stationType: 'FF',
    distanceKm: 10.1,
    lat: 53.990452,
    lng: 11.886580,
  },
  {
    id: 'ext_reddelich',
    name: 'FF Reddelich',
    shortName: 'Reddelich',
    address: 'Suhring, 18209 Reddelich',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 11.6,
    lat: 54.083994,
    lng: 11.842952,
  },
  {
    id: 'ext_radegast',
    name: 'FF Radegast',
    shortName: 'Radegast',
    address: 'An der Eiche, 18239 Satow (OT Radegast)',
    municipality: 'Gemeinde Satow',
    stationType: 'FF',
    distanceKm: 12.8,
    lat: 53.966868,
    lng: 11.851153,
  },
  {
    id: 'ext_steffenshagen',
    name: 'FF Steffenshagen',
    shortName: 'Steffenshagen',
    address: 'Dorfstraße 17b, 18209 Steffenshagen',
    municipality: 'Amt Bad Doberan-Land',
    stationType: 'FF',
    distanceKm: 12.8,
    lat: 54.104664,
    lng: 11.821926,
  },
];

export function getBrigadeById(id: string): BrigadeDefinition {
  return BRIGADES.find((b) => b.id === id) || BRIGADES[0];
}

export function findNearestLocalBrigade(lat: number, lng: number): BrigadeDefinition {
  let best = LOCAL_BRIGADES[0];
  let bestDistSq = Infinity;
  for (const b of LOCAL_BRIGADES) {
    const dLat = b.lat - lat;
    const dLng = (b.lng - lng) * 0.6;
    const dSq = dLat * dLat + dLng * dLng;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = b;
    }
  }
  return best;
}

export const MAP_HOTSPOTS: MapHotspot[] = [
  {
    id: 'gesamtamt',
    label: 'Amt Warnow-West',
    description: 'Gesamtübersicht aller 7 Gemeinden im Landkreis Rostock',
    lat: 54.065,
    lng: 12.055,
    zoom: 11,
  },
  {
    id: 'a20-west',
    label: 'BAB A20 AS Rostock-West',
    description: 'Autobahnkreuzung A20 / B103, Kritzmow – hoher Schwerlastverkehr',
    lat: 54.0628,
    lng: 12.0785,
    zoom: 14,
  },
  {
    id: 'a20-sued',
    label: 'BAB A20 AS Rostock-Süd',
    description: 'Abschnitt Papendorf / Warnow-Querung & Anschlussstelle 15',
    lat: 54.0285,
    lng: 12.1355,
    zoom: 14,
  },
  {
    id: 'b103',
    label: 'B103 Korridor',
    description: 'Schnellstraße Kritzmow – Lambrechtshagen – Lichtenhagen',
    lat: 54.1015,
    lng: 12.0595,
    zoom: 13,
  },
  {
    id: 'ostseepark',
    label: 'Ostsee-Park Sievershagen',
    description: 'Großes Einkaufs- & Gewerbezentrum (BMA-Schwerpunkt)',
    lat: 54.0955,
    lng: 12.0442,
    zoom: 15,
  },
  {
    id: 'warnow',
    label: 'Warnow (Papendorf/Pölchow)',
    description: 'Offene Löschwasserentnahme, Hochwasser & Wasserrettung',
    lat: 54.0155,
    lng: 12.1295,
    zoom: 13,
  },
  {
    id: 'kueste',
    label: 'Elmenhorst / Küste',
    description: 'L12 Küstenbereich, Stoltera & Sommer-Ausflugsverkehr',
    lat: 54.1485,
    lng: 12.0015,
    zoom: 14,
  },
];

export const INCIDENT_KEYWORDS = [
  'B1 - Kleinbrand',
  'B2 - Mittelbrand / Gebäude',
  'B3 - Großbrand / Vollbrand',
  'BMA - Brandmeldeanlage',
  'B-FLÄCHE - Feld- / Waldbrand',
  'H1 - Hilfeleistung Klein / Baum auf Straße',
  'H2 - VU eingeklemmte Person (A20 / B103)',
  'H-ÖL - Auslaufende Betriebsstoffe / Ölspur',
  'H-WASSER - Wasserrettung / Hochwasser Warnow',
  'ABC1 - Gefahrgutaustritt',
  'SONST - Brandsicherheitswache / Amtshilfe',
];

export const CORRIDOR_TAGS = [
  'BAB A20',
  'B103 Schnellstraße',
  'L10 / L12 / L13',
  'Warnow / Gewässer',
  'Ostsee-Park / Gewerbe',
  'DB-Bahnstrecke',
  'Ortslage / Wohngebiet',
  'Wald / Landwirtschaft',
];

// Umfassender Fahrzeug- & Einsatzmittelkatalog (alle Einträge <= 40 Zeichen gemäß Firestore-Regeln)
export const VEHICLE_TYPE_GROUPS: VehicleTypeGroup[] = [
  {
    group: 'Feuerwehr – Lösch- & Tanklöschfahrzeuge',
    types: [
      'HLF 20',
      'HLF 10',
      'LF 20',
      'LF 10',
      'LF 20 KatS',
      'LF 16/12',
      'LF 8/6',
      'TLF 4000',
      'TLF 3000',
      'TLF 2000',
      'TLF 16/25',
      'GTLF',
      'TSF-W',
      'TSF',
      'MLF',
      'KLF',
      'PTLF',
      'FLF',
    ],
  },
  {
    group: 'Feuerwehr – Führung, Hubrettung & Sonderfahrzeuge',
    types: [
      'ELW 1',
      'ELW 2',
      'KdoW',
      'DLK 23/12',
      'DLK 18/12',
      'TMF / HAB',
      'RW',
      'RW 1',
      'RW 2',
      'VRW',
      'GW-L1',
      'GW-L2',
      'GW-G (Gefahrgut)',
      'GW-A (Atemschutz)',
      'GW-T (Technik)',
      'GW-W (Wasserrettung)',
      'GW-Öl',
      'GW-Dekon P',
      'WLF + AB',
      'SW 2000',
      'FwK (Feuerwehrkran)',
      'MTF / MTW',
      'MZF',
      'Mehrzweckboot (MZB)',
      'Drohneneinheit (UAV)',
    ],
  },
  {
    group: 'Rettungsdienst & Luftrettung',
    types: [
      'RTW (Rettungswagen)',
      'NEF (Notarzt)',
      'NAW (Notarztwagen)',
      'GRTW (Großraum-RTW)',
      'KTW (Krankentransport)',
      'KTW Typ B (KatS)',
      'ITW (Intensivtransport)',
      'S-RTW (Schwerlast)',
      'RTH (Rettungshubschrauber)',
      'ITH (Intensivhubschrauber)',
      'ELW-RD / SanEL',
      'KdoW LNA (Leitender Notarzt)',
      'KdoW OrgL (Org. Leiter RD)',
      'Baby-NAW',
    ],
  },
  {
    group: 'Medical Task Force (MTF / Bund)',
    types: [
      'FüKW MTF (Führung)',
      'ELW 1 MTF',
      'KdoW MTF',
      'MTW Führung MTF',
      'GW-San MTF (Bund)',
      'LKW-BHP 50 (MTF Behandlung)',
      'ArztTrKW (MTF Behandlung)',
      'KTW Typ B (ZS / Bund MTF)',
      'MTW Transportgruppe MTF',
      'GW-Dekon V (MTF Verletzte)',
      'GW-Logistik MTF',
      'LKW-Technik & Vers. (MTF)',
      'MTW Versorgung MTF',
    ],
  },
  {
    group: 'Katastrophenschutz, Sanität, THW & DLRG',
    types: [
      'GW-San (KatS Sanität)',
      'ELW 1 KatS / FüKW',
      'NKTW-B (SEG Transport)',
      'MTW San (Sanitätszug)',
      'SEG-Behandlung',
      'SEG-Transport',
      'GW-Bt / BtLKW (Betreuung)',
      'BtKombi / MTW Betreuung',
      'FKH / Feldkochherd (Verpflegung)',
      'GW-TeSi (Technik & Sicherheit)',
      'GW-PSNV / Krisenintervention',
      'GW-Dekon P (KatS / CBRN)',
      'ABC-ErkKW (CBRN)',
      'THW GKW',
      'THW MzKW / MzGW',
      'THW Radlader / Bagger',
      'THW Beleuchtung / NEA',
      'THW Wassergefahren / Boot',
      'DLRG / Wasserwacht',
      'Rettungshundestaffel (RHS)',
    ],
  },
  {
    group: 'Polizei & Behörden',
    types: [
      'FuStW (Polizei)',
      'Autobahnpolizei (A20)',
      'Polizeihubschrauber',
      'Kriminalpolizei (Kripo)',
      'Ordnungsamt / Gemeinde',
      'Amtsverwaltung / Bürgermeister',
      'Umwelt- / Wasserbehörde',
      'Veterinäramt',
      'Forstamt / Förster',
    ],
  },
  {
    group: 'Fachdienste, Bergung, Versorger & Bestattung',
    types: [
      'Bestatter / Bestattungsdienst',
      'Notfallseelsorge / PSNV',
      'Abschlepp- / Bergungsdienst',
      'Schwerlast-Bergungskran',
      'Autobahn- / Straßenmeisterei',
      'Ölspurbeseitigung / Reinigung',
      'Energieversorger (Strom)',
      'Gasversorger / Notdienst',
      'Wasser- / Abwasserverband',
      'DB Notfallmanager',
      'Schornsteinfeger',
      'Statiker / Baufachberater',
      'Tierrettung / Jagdpächter',
      'Bauhof Gemeinde',
      'Pressesprecher / Medien',
    ],
  },
];

export const VEHICLE_TYPES: string[] = VEHICLE_TYPE_GROUPS.flatMap((g) => g.types);

export const FIRE_RANKS = [
  'Feuerwehrmann / -frau',
  'Oberfeuerwehrmann / -frau',
  'Hauptfeuerwehrmann / -frau',
  'Löschmeister / -in',
  'Oberlöschmeister / -in',
  'Hauptlöschmeister / -in',
  'Brandmeister / -in',
  'Oberbrandmeister / -in',
  'Hauptbrandmeister / -in',
  'Stv. Ortswehrführer / -in',
  'Ortswehrführer / -in',
  'Stv. Gemeindewehrführer / -in',
  'Gemeindewehrführer / -in',
  'Stv. Amtswehrführer / -in',
  'Amtswehrführer / -in',
];

export const FMS_STATUS_META: Record<
  FmsStatus,
  { code: FmsStatus; label: string; short: string; textClass: string; bgClass: string }
> = {
  '1': {
    code: '1',
    label: '1 · Frei auf Funk',
    short: 'Frei Funk',
    textClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500/10 border-emerald-500/30',
  },
  '2': {
    code: '2',
    label: '2 · Frei auf Wache',
    short: 'Frei Wache',
    textClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500/10 border-emerald-500/30',
  },
  '3': {
    code: '3',
    label: '3 · Einsatz übernommen',
    short: 'Anfahrt',
    textClass: 'text-amber-400',
    bgClass: 'bg-amber-500/10 border-amber-500/30',
  },
  '4': {
    code: '4',
    label: '4 · Am Einsatzort',
    short: 'Einsatzort',
    textClass: 'text-red-400',
    bgClass: 'bg-red-500/10 border-red-500/30',
  },
  '6': {
    code: '6',
    label: '6 · Nicht einsatzbereit',
    short: 'Außer Dienst',
    textClass: 'text-slate-400',
    bgClass: 'bg-slate-800/70 border-slate-700',
  },
};

export const INCIDENT_STATUS_META: Record<
  IncidentStatus,
  { label: string; textClass: string }
> = {
  aktiv: { label: 'Aktiv im Einsatz', textClass: 'text-red-400 font-bold' },
  in_bearbeitung: { label: 'In Nachbearbeitung', textClass: 'text-amber-400 font-semibold' },
  abgeschlossen: { label: 'Abgeschlossen', textClass: 'text-slate-400 font-medium' },
};

export const BRIGADE_LEADER_ROLES: UserRole[] = [
  'gemeindewehrfuehrer',
  'stv_gemeindewehrfuehrer',
  'ortswehrfuehrer',
  'stv_ortswehrfuehrer',
  'wehrfuehrer',
];

export function isBrigadeLeaderRole(role: UserRole): boolean {
  return BRIGADE_LEADER_ROLES.includes(role);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  amtswehrfuehrer: 'Inhaber',
  gemeindewehrfuehrer: 'Gemeindewehrführer',
  stv_gemeindewehrfuehrer: 'Stv. Gemeindewehrführer',
  ortswehrfuehrer: 'Ortswehrführer',
  stv_ortswehrfuehrer: 'Stv. Ortswehrführer',
  wehrfuehrer: 'Wehrführung',
  einsatzkraft: 'Einsatzkraft',
};

export const REGIONAL_HIGHLIGHTS = [
  {
    id: 'a20',
    title: 'BAB A20 (AS Rostock-West & Rostock-Süd)',
    detail:
      'Hohes LKW-Aufkommen, begrenzte Löschwasserversorgung auf der Trasse — Pendelverkehr mit TLF 4000 & Absicherung im Amtsverbund.',
    hotspotId: 'a20-west',
  },
  {
    id: 'b103',
    title: 'B103 Schnellstraße (Kritzmow – Lichtenhagen)',
    detail:
      'Zentrale Verkehrsachse Richtung Warnemünde & Überseehafen. Bei VU/Sperrung Umleitung über L10 / Lambrechtshagen abstimmen.',
    hotspotId: 'b103',
  },
  {
    id: 'ostseepark',
    title: 'Ostsee-Park Sievershagen & Gewerbegebiete',
    detail:
      'BMA-Schwerpunkt und Großobjekte in Lambrechtshagen, Kritzmow und Papendorf — vorgeplante Bereitstellungsräume beachten.',
    hotspotId: 'ostseepark',
  },
  {
    id: 'warnow',
    title: 'Warnow-Niederung & Küstenraum Elmenhorst',
    detail:
      'Offene Löschwasserentnahme bei Papendorf/Pölchow, Hochwasser- und Sturmlagen entlang Warnow und Küstenwald Stoltera.',
    hotspotId: 'warnow',
  },
];

export function getGermanWeekNumber(date: Date): number {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
