import { HazmatEntry } from '../types';

export interface AdrClassInfo {
  code: string;
  title: string;
  shortTitle: string;
  colorClass: string;
  summary: string;
}

export const ADR_CLASSES: AdrClassInfo[] = [
  {
    code: '2',
    title: 'Klasse 2 · Gase',
    shortTitle: 'Kl. 2 Gase',
    colorClass: 'bg-red-500/15 text-red-300 border-red-500/40',
    summary: 'Verdichtete, verflüssigte oder unter Druck gelöste Gase (entzündbar, erstickend oder giftig).',
  },
  {
    code: '3',
    title: 'Klasse 3 · Entzündbare flüssige Stoffe',
    shortTitle: 'Kl. 3 Flüssig',
    colorClass: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    summary: 'Kraftstoffe, Alkohole, Lösemittel, Farben und Lacke mit entzündbaren Dämpfen.',
  },
  {
    code: '4',
    title: 'Klasse 4 · Entzündbare feste Stoffe',
    shortTitle: 'Kl. 4 Fest',
    colorClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    summary: 'Entzündbare Feststoffe, selbstentzündliche Stoffe und wasserreaktive Stoffe.',
  },
  {
    code: '5',
    title: 'Klasse 5 · Entzündend (oxidierend) wirkende Stoffe',
    shortTitle: 'Kl. 5 Oxidierend',
    colorClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    summary: 'Brandfördernde Stoffe, Peroxide und bestimmte Düngemittel (starke Brandbeschleunigung).',
  },
  {
    code: '6',
    title: 'Klasse 6 · Giftige & ansteckungsgefährliche Stoffe',
    shortTitle: 'Kl. 6 Giftig',
    colorClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
    summary: 'Gesundheitsgefährdende Chemikalien und medizinische Abfälle (strenger Atemschutz).',
  },
  {
    code: '8',
    title: 'Klasse 8 · Ätzende Stoffe',
    shortTitle: 'Kl. 8 Ätzend',
    colorClass: 'bg-slate-500/20 text-slate-200 border-slate-400/50',
    summary: 'Säuren und Laugen, die Haut, Augen, Atemwege sowie Metalle stark schädigen.',
  },
  {
    code: '9',
    title: 'Klasse 9 · Verschiedene gefährliche Stoffe & Gegenstände',
    shortTitle: 'Kl. 9 Sonstige / Akkus',
    colorClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    summary: 'Lithium-Batterien, umweltgefährdende Stoffe, erwärmte Stoffe und Asbest.',
  },
];

export interface DecodedAdrCode {
  raw: string;
  waterProhibited: boolean;
  primaryMeaning: string;
  secondaryMeanings: string[];
  summary: string;
  gamsHint: string;
}

const ADR_PRIMARY_DIGIT: Record<string, string> = {
  '2': 'Entweichen von Gas durch Druck oder chemische Reaktion',
  '3': 'Entzündbarkeit flüssiger Stoffe (Dämpfe) und Gase oder selbsterhitzungsfähiger flüssiger Stoff',
  '4': 'Entzündbarkeit fester Stoffe oder selbsterhitzungsfähiger fester Stoff',
  '5': 'Oxidierende (brandfördernde) Wirkung',
  '6': 'Giftigkeit oder Ansteckungsgefahr',
  '7': 'Radioaktivität',
  '8': 'Ätzwirkung',
  '9': 'Gefahr einer spontanen heftigen Reaktion oder umweltgefährdende / sonstige Gefahr',
};

const ADR_SECONDARY_DIGIT: Record<string, string> = {
  '0': 'Keine Zusatzgefahr (nur Hauptgefahr)',
  '2': 'Entweichen von Gas (erstickend / Druck)',
  '3': 'Entzündbarkeit / Brandgefahr',
  '4': 'Entzündbarer fester Stoff / geschmolzener Zustand',
  '5': 'Oxidierende (brandfördernde) Wirkung',
  '6': 'Giftigkeit / Gesundheitsgefahr',
  '7': 'Radioaktivität',
  '8': 'Ätzwirkung',
  '9': 'Gefahr einer spontanen heftigen Reaktion (Polymerisation / Zersetzung)',
};

const ADR_SPECIAL_CODES: Record<string, string> = {
  '20': 'Erstickendes Gas oder Gas ohne Zusatzgefahr',
  '22': 'Tiefgekühlt verflüssigtes Gas, erstickend (Kälteverbrennungsgefahr)',
  '223': 'Tiefgekühlt verflüssigtes Gas, entzündbar',
  '225': 'Tiefgekühlt verflüssigtes Gas, oxidierend (brandfördernd)',
  '23': 'Entzündbares Gas',
  '238': 'Entzündbares Gas, ätzend',
  '239': 'Entzündbares Gas, das spontan zu einer heftigen Reaktion führen kann',
  '25': 'Oxidierendes (brandförderndes) Gas',
  '26': 'Giftiges Gas',
  '263': 'Giftiges Gas, entzündbar',
  '265': 'Giftiges Gas, oxidierend',
  '268': 'Giftiges Gas, ätzend',
  '30': 'Entzündbarer flüssiger Stoff (Flammpunkt 23 °C bis 60 °C) oder Diesel/Heizöl',
  '33': 'Leicht entzündbarer flüssiger Stoff (Flammpunkt unter 23 °C)',
  '333': 'Pyrophorer flüssiger Stoff (selbstentzündlich an Luft)',
  '336': 'Leicht entzündbarer flüssiger Stoff, giftig',
  '338': 'Leicht entzündbarer flüssiger Stoff, ätzend',
  '36': 'Entzündbarer flüssiger Stoff, schwach giftig',
  '38': 'Entzündbarer flüssiger Stoff, schwach ätzend',
  '40': 'Entzündbarer fester Stoff oder selbsterhitzungsfähiger Stoff',
  '44': 'Entzündbarer fester Stoff in geschmolzenem Zustand bei erhöhter Temperatur',
  '50': 'Oxidierender (brandfördernder) Stoff',
  '55': 'Stark oxidierender (brandfördernder) Stoff',
  '58': 'Oxidierender Stoff, ätzend',
  '60': 'Giftiger oder schwach giftiger Stoff',
  '606': 'Ansteckungsgefährlicher Stoff',
  '63': 'Giftiger Stoff, entzündbar',
  '66': 'Sehr giftiger Stoff',
  '68': 'Giftiger Stoff, ätzend',
  '80': 'Ätzender oder schwach ätzender Stoff',
  '83': 'Ätzender Stoff, entzündbar',
  '86': 'Ätzender Stoff, giftig',
  '88': 'Stark ätzender Stoff',
  '90': 'Umweltgefährdender Stoff / verschiedene gefährliche Stoffe',
  '99': 'Verschiedene gefährliche Stoffe in erwärmtem Zustand (Verbrennungsgefahr)',
  'X338': 'Leicht entzündbarer, ätzender flüssiger Stoff – reagiert gefährlich mit Wasser!',
  'X423': 'Fester Stoff, der mit Wasser gefährlich unter Bildung entzündbarer Gase reagiert!',
  'X80': 'Ätzender Stoff – reagiert gefährlich mit Wasser!',
  'X88': 'Stark ätzender Stoff – reagiert gefährlich mit Wasser!',
};

/**
 * Decodes any ADR Hazard Identification Number (Kemler-Zahl) into German firefighter guidance.
 */
export function decodeAdrKemlerCode(rawInput: string): DecodedAdrCode | null {
  const cleaned = rawInput.trim().toUpperCase().replace(/\s+/g, '');
  if (!/^X?[2-9][0-9]{1,2}$/.test(cleaned)) {
    return null;
  }

  const waterProhibited = cleaned.startsWith('X');
  const digits = waterProhibited ? cleaned.slice(1) : cleaned;
  const d1 = digits[0];
  const d2 = digits[1];
  const d3 = digits[2];

  const primaryMeaning = ADR_PRIMARY_DIGIT[d1] || 'Gefahrstoff';
  const secondaryMeanings: string[] = [];

  if (d2 === d1) {
    secondaryMeanings.push(`Verstärkte Hauptgefahr (Ziffer ${d1}${d1} verdoppelt)`);
  } else if (d2 && d2 !== '0') {
    secondaryMeanings.push(ADR_SECONDARY_DIGIT[d2] || `Zusatzgefahr ${d2}`);
  } else if (d2 === '0' && !d3) {
    secondaryMeanings.push(ADR_SECONDARY_DIGIT['0']);
  }

  if (d3) {
    if (d3 === d2) {
      secondaryMeanings.push(`Verstärkte Zusatzgefahr (Ziffer ${d2}${d2})`);
    } else if (d3 !== '0') {
      secondaryMeanings.push(ADR_SECONDARY_DIGIT[d3] || `Weitere Zusatzgefahr ${d3}`);
    }
  }

  const special = ADR_SPECIAL_CODES[cleaned] || ADR_SPECIAL_CODES[digits];
  const summary =
    special ||
    `${primaryMeaning}${secondaryMeanings.length > 0 ? ` · ${secondaryMeanings.join(' · ')}` : ''}${
      waterProhibited ? ' · KEIN WASSER EINSETZEN!' : ''
    }`;

  let gamsHint =
    'GAMS-Regel anwenden: Mit dem Wind annähern, mind. 50 m absperren, umluftunabhängigen Atemschutz (PA) tragen und Fachberater / Gefahrgutzug anfordern.';
  if (waterProhibited) {
    gamsHint =
      'ACHTUNG „X“: Stoff reagiert gefährlich mit Wasser! Keinen Wasserstrahl einsetzen, nur mit Trockenlöschmitteln (z. B. Pulver / Sand) oder nach Fachberater-Freigabe arbeiten.';
  } else if (d1 === '2') {
    gamsHint =
      'Gasgefahr: Mind. 50–100 m absperren, Zündquellen ausschließen, Leckage nur unter PA mit Messgeräten erkunden, Behälter bei Brand aus Deckung kühlen.';
  } else if (d1 === '3') {
    gamsHint =
      'Brand- und Explosionsgefahr: Zündquellen fernhalten, Kanalisation schützen, Schaummittel vorhalten, Ausbreitung eindämmen.';
  } else if (d1 === '8') {
    gamsHint =
      'Ätzgefahr: Haut- und Augenschutz (CSA / Spritzschutz + PA), Stoff nicht unkontrolliert in Gewässer einleiten, Dekon-Platz einrichten.';
  }

  return {
    raw: cleaned,
    waterProhibited,
    primaryMeaning,
    secondaryMeanings,
    summary,
    gamsHint,
  };
}

export const GAMS_STEPS = [
  {
    letter: 'G',
    title: 'Gefahr erkennen',
    detail:
      'Aus sicherer Entfernung mit dem Wind erkunden. Orange Warntafel (Gefahrnummer/UN-Nummer), Gefahrzettel, Beförderungspapiere und Windrichtung prüfen.',
  },
  {
    letter: 'A',
    title: 'Absperren',
    detail:
      'Gefahrenbereich großräumig absperren (Standard mind. 50 m, bei Gasen/Großlagen 100–300 m). Unbeteiligte fernhalten, Zündquellen ausschließen.',
  },
  {
    letter: 'M',
    title: 'Menschenrettung durchführen',
    detail:
      'Sofortige Rettung Verletzter aus dem Gefahrenbereich unter geeignetem Atemschutz (PA) und Schutzkleidung. Kontaminierte Personen von anderen trennen.',
  },
  {
    letter: 'S',
    title: 'Spezialkräfte nachfordern',
    detail:
      'Frühzeitig Gefahrgutzug Landkreis Rostock, Messkomponente, Fachberater Chemie, Rettungsdienst sowie Umweltbehörde / Polizei über Leitstelle anfordern.',
  },
];

export const HAZMAT_ENTRIES: HazmatEntry[] = [
  // ===================== KLASSE 3: KRAFTSTOFFE, ÖLE & LÖSEMITTEL =====================
  {
    unNumber: '1202',
    adrCode: '30',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'III',
    name: 'Dieselkraftstoff / Heizöl (leicht)',
    aliases: ['Diesel', 'Heizöl', 'Gasöl', 'Kraftstoff', 'Heizöl EL'],
    dangerLabels: ['3', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 50 m (bei Tankbrand 100 m)',
    ppe: 'Vollständige Feuerschutzkleidung, umluftunabhängiger Atemschutz (PA) bei Brand oder Dämpfen, chemikalienbeständige Handschuhe.',
    hazards: [
      'Entzündbare Flüssigkeit (Flammpunkt > 55 °C), starke Rauchentwicklung im Brandfall.',
      'Stark wassergefährdend (WGK 2) – schwimmt auf Wasser und breitet sich rasch in Kanalisation/Gewässern aus.',
      'Rutschgefahr auf Fahrbahnen (insbesondere A20 / B103).',
    ],
    firefightingMeasures: [
      'Schaum (AFFF / Mehrbereichsschaum), Pulver oder CO₂ einsetzen; Wasser nur als Sprühstrahl zur Behälterkühlung verwenden.',
      'Keinen Vollstrahl in brennende Lache richten (Ausbreitungs- und Überkochgefahr).',
      'Angrenzende Tankkammern kontinuierlich aus Deckung kühlen.',
    ],
    spillMeasures: [
      'Kanaleinläufe, Gullys und Gräben sofort mit Dichtkissen, Kanalabdeckungen oder Bindemittel sichern.',
      'Auslaufenden Kraftstoff mit Ölbindemittel abstreuen oder in geeigneten Auffangbehältern sichern.',
      'Bei größeren Mengen Umweltbehörde / Untere Wasserbehörde und Fachfirma zur Ölschadenbeseitigung anfordern.',
    ],
    firstAid: [
      'Betroffene an die frische Luft bringen; benetzte Kleidung ausziehen.',
      'Haut gründlich mit Wasser und Seife reinigen; Augen mind. 10 Min. mit Wasser spülen.',
      'Bei Verschlucken kein Erbrechen herbeiführen (Aspirationsgefahr) – sofort Notarzt/Rettungsdienst.',
    ],
    decontamination: 'Dekon-Stufe I (Einsatzstellenhygiene, benetzte PSA ablegen und verpacken).',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1203',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II',
    name: 'Benzin / Ottokraftstoff',
    aliases: ['Benzin', 'Super', 'E10', 'Ottokraftstoff', 'Kraftstoff', 'Tankwagen'],
    dangerLabels: ['3', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 50–100 m (bei Tankbrand 150–300 m)',
    ppe: 'Vollständige Feuerschutzkleidung und PA. Keine elektrostatisch aufladbare Ausrüstung; Ex-Messgerät einsetzen.',
    hazards: [
      'Leicht entzündbare Flüssigkeit (Flammpunkt < -20 °C)! Dämpfe sind schwerer als Luft und bilden am Boden explosive Gemische.',
      'Rückzündungsgefahr über weite Strecken (z. B. über Straßengräben oder Kanalisation).',
      'Gesundheitsschädlich beim Einatmen (Betäubungswirkung) und stark wassergefährdend.',
    ],
    firefightingMeasures: [
      'Brandbekämpfung mit Schaum (Schaumteppich geschlossen halten) oder Pulver; im Freien auf Rückzündung achten.',
      'Behälter aus sicherer Deckung mit viel Wassersprühstrahl kühlen.',
      'Löschwasser unbedingt zurückhalten – brennender Kraftstoff schwimmt auf Wasser.',
    ],
    spillMeasures: [
      'Alle Zündquellen sofort beseitigen (Motoren abstellen, kein Funkenflug, Ex-geschützte Geräte verwenden).',
      'Ausgelaufene Lache präventiv mit Schaumteppich abdecken, um Dampfbildung zu unterdrücken.',
      'Kanalisation abdichten, Ex-Messungen in angrenzenden Schächten und Kellern durchführen.',
    ],
    firstAid: [
      'Verletzte sofort aus Gefahrenbereich an frische Luft bringen, kontaminierte Kleidung entfernen.',
      'Haut und Augen gründlich spülen; kein Erbrechen auslösen.',
      'Bei Bewusstlosigkeit stabile Seitenlage, Sauerstoffgabe und sofortige ärztliche Versorgung.',
    ],
    decontamination: 'Dekon-Stufe I–II (sofortiges Ablegen benetzter Schutzkleidung wegen Durchzündungsgefahr).',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1223',
    adrCode: '30',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'III',
    name: 'Kerosin / Petroleum',
    aliases: ['Kerosin', 'Flugkraftstoff', 'Jet A-1', 'Petroleum'],
    dangerLabels: ['3', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 50 m (bei Brand 100–200 m)',
    ppe: 'Vollständige Feuerschutzkleidung und PA; ölbeständige Handschuhe.',
    hazards: [
      'Entzündbare Flüssigkeit mit intensiver Wärme- und Rußentwicklung bei Brand.',
      'Gewässergefährdend, bildet dichte Ölfilme auf Wasseroberflächen.',
      'Dämpfe können in geschlossenen Räumen oder Senken zündfähige Gemische bilden.',
    ],
    firefightingMeasures: [
      'Schaum (AFFF) oder Pulver einsetzen; keinen Vollstrahl direkt in die Flüssigkeit richten.',
      'Benachbarte Behälter und Fahrzeuge mit Wassersprühstrahl kühlen.',
    ],
    spillMeasures: [
      'Zündquellen fernhalten, Kanalisation und Oberflächengewässer unverzüglich abdichten.',
      'Mit Ölbindemittel eindämmen oder mit explosionsgeschützten Pumpen umpumpen.',
    ],
    firstAid: [
      'An frische Luft bringen, benetzte Kleidung entfernen, Haut mit Wasser und Seife waschen.',
      'Kein Erbrechen auslösen; ärztliche Abklärung bei Einatmen von Dämpfen/Nebel.',
    ],
    decontamination: 'Dekon-Stufe I (Einsatzstellenhygiene).',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1170',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II',
    name: 'Ethanol / Ethanol-Lösung',
    aliases: ['Alkohol', 'Spiritus', 'Brennspiritus', 'Desinfektionsmittel', 'Bioethanol'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50 m (bei Großbehältern 100 m)',
    ppe: 'Vollständige Feuerschutzkleidung, PA, Wärmebildkamera (Flamme oft kaum sichtbar!).',
    hazards: [
      'Leicht entzündbar – brennt mit blassblauer, bei Tageslicht nahezu unsichtbarer Flamme!',
      'Dämpfe sind schwerer als Luft und explosionsfähig.',
      'Zerstört normalen Schaum – zwingend alkoholbeständigen Schaum verwenden.',
    ],
    firefightingMeasures: [
      'Zwingend alkoholbeständigen Schaum (AFFF-AR) oder viel Wassersprühstrahl (Verdünnungseffekt) einsetzen.',
      'Wärmebildkamera zur Erkennung unsichtbarer Flammen und Glutnester verwenden.',
      'Behälter aus Deckung kühlen.',
    ],
    spillMeasures: [
      'Zündquellen beseitigen, Kanalisation sichern (Explosionsgefahr in Kanälen!).',
      'Kleinere Mengen mit viel Wasser verdünnen (nur bei Freigabe durch Umweltbehörde) oder mit Bindemittel aufnehmen.',
    ],
    firstAid: [
      'Frische Luft, benetzte Kleidung ausziehen, Augen und Haut mit Wasser spülen.',
      'Bei großflächiger Exposition oder Einatmen hoher Konzentrationen Rettungsdienst hinzuziehen.',
    ],
    decontamination: 'Dekon-Stufe I (Abspülen mit Wasser).',
    eriReference: 'ERI-Card 3-10',
  },
  {
    unNumber: '1090',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II',
    name: 'Aceton',
    aliases: ['Propanon', 'Lösemittel', 'Nagellackentferner', 'Verdünner'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Extrem leicht entzündbar (Flammpunkt -18 °C); sehr schnelle Bildung explosionsfähiger Dampf-Luft-Gemische.',
      'Vollständig wasserlöslich – zerstört Standard-Löschschaum.',
      'Reizt Augen und Atemwege, wirkt narkotisierend.',
    ],
    firefightingMeasures: [
      'Alkoholbeständigen Schaum (AFFF-AR), Pulver oder CO₂ verwenden.',
      'Behälter intensiv kühlen; Rückzündungsgefahr beachten.',
    ],
    spillMeasures: [
      'Zündquellen ausschalten, Kanalisation abdichten und mit Ex-Messgerät prüfen.',
      'Mit alkoholbeständigem Schaum abdecken oder mit inertem Bindemittel aufnehmen.',
    ],
    firstAid: [
      'Frische Luft, Augen sofort 10–15 Min. spülen, kontaminierte Kleidung entfernen.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-10',
  },
  {
    unNumber: '1219',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II',
    name: 'Isopropanol (Isopropylalkohol)',
    aliases: ['2-Propanol', 'Desinfektionsmittel', 'Scheibenreiniger', 'Alkohol'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'Feuerschutzkleidung, PA, Schutzbrille.',
    hazards: [
      'Leicht entzündbare Flüssigkeit (Flammpunkt 12 °C), explosive Dämpfe am Boden.',
      'Reizt Augen und Schleimhäute, wirkt betäubend.',
    ],
    firefightingMeasures: [
      'Alkoholbeständigen Schaum (AR), Pulver oder Wassersprühstrahl einsetzen.',
      'Gefährdete Fässer und IBC-Container kühlen.',
    ],
    spillMeasures: [
      'Zündquellen fernhalten, Kanalisation abdichten, Flüssigkeit binden oder sicher auffangen.',
    ],
    firstAid: [
      'Frische Luft, Augen gründlich spülen, ärztliche Untersuchung bei Symptomen.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-10',
  },
  {
    unNumber: '1230',
    adrCode: '336',
    adrClass: '3',
    classificationCode: 'FT1',
    packingGroup: 'II',
    name: 'Methanol',
    aliases: ['Methylalkohol', 'Holzgeist', 'Brennstoffzelle'],
    dangerLabels: ['3', '6.1'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 100 m',
    ppe: 'PA, vollständige Feuerschutzkleidung, bei Leckage ohne Brand Chemikalienschutzanzug (CSA) erwägen, Wärmebildkamera.',
    hazards: [
      'Leicht entzündbar UND giftig (auch über Hautresorption)!',
      'Brennt mit nahezu unsichtbarer Flamme – zwingend Wärmebildkamera einsetzen.',
      'Gefahr schwerer Augen- und Nervenschäden bei Aufnahme.',
    ],
    firefightingMeasures: [
      'Alkoholbeständigen Schaum (AFFF-AR) oder viel Wassersprühstrahl; Löschwasser zwingend auffangen.',
      'Mit Wärmebildkamera auf unsichtbare Flammen kontrollieren.',
    ],
    spillMeasures: [
      'Sofort großräumig absperren, Kanalisation abdichten, Zündquellen beseitigen.',
      'Hautkontakt strikt vermeiden; Fachberater / Gefahrgutzug anfordern.',
    ],
    firstAid: [
      'Sofort Notarzt mit Hinweis „Methanol-Exposition“ alarmieren (Antidot-Behandlung im Krankenhaus).',
      'Benetzte Kleidung sofort ablegen, Haut/Augen intensiv spülen.',
    ],
    decontamination: 'Dekon-Stufe II (Dekon-Platz für Einsatzkräfte einrichten).',
    eriReference: 'ERI-Card 3-17',
  },
  {
    unNumber: '1263',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II / III',
    name: 'Farbe / Farbzubehörstoffe (Lacke, Verdünner)',
    aliases: ['Lack', 'Farben', 'Verdünnung', 'Grundierung', 'Anstrichmittel'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'Feuerschutzkleidung, PA, chemikalienbeständige Handschuhe.',
    hazards: [
      'Entzündbare Dämpfe (oft schwerer als Luft), starke Ruß- und Schadstoffbildung bei Brand.',
      'Wassergefährdend – darf nicht in Kanalisation oder Erdreich gelangen.',
    ],
    firefightingMeasures: [
      'Alkoholbeständigen Schaum, Pulver oder CO₂ verwenden; Gebinde kühlen (Berstgefahr bei Erwärmung).',
    ],
    spillMeasures: [
      'Kanaleinläufe abdecken, mit Bindemittel aufnehmen und in dichte Überfässer umladen.',
    ],
    firstAid: [
      'Frische Luft, Haut reinigen (keine Lösemittel zur Hautreinigung verwenden), Augen spülen.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1294',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II',
    name: 'Toluol',
    aliases: ['Methylbenzol', 'Lösemittel', 'Verdünner'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Leicht entzündbare Flüssigkeit (Flammpunkt 4 °C), Dämpfe bilden explosionsfähige Gemische.',
      'Gesundheitsschädlich beim Einatmen, stark wassergefährdend.',
    ],
    firefightingMeasures: [
      'Schaum, Pulver oder CO₂; Behälter kühlen, Löschwasser zurückhalten.',
    ],
    spillMeasures: [
      'Zündquellen ausschließen, mit Schaum abdecken, Kanalisation abdichten.',
    ],
    firstAid: [
      'Frische Luft, benetzte Kleidung entfernen, kein Erbrechen auslösen, Arzt hinzuziehen.',
    ],
    decontamination: 'Dekon-Stufe I–II.',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1993',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'I / II / III',
    name: 'Entzündbarer flüssiger Stoff, n.a.g.',
    aliases: ['Sammelbezeichnung', 'Lösemittelgemisch', 'Brennbare Flüssigkeit', 'Kraftstoffgemisch'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät; Beförderungspapier für genaue Inhaltsstoffe prüfen!',
    hazards: [
      'Sammelposition – exakte Eigenschaften (z. B. Wasserlöslichkeit/Toxizität) zwingend aus den Beförderungspapieren ablesen!',
      'Hohe Brand- und Explosionsgefahr durch Dämpfe.',
    ],
    firefightingMeasures: [
      'Vorsorglich alkoholbeständigen Schaum (AFFF-AR) oder Pulver verwenden, Behälter aus Deckung kühlen.',
    ],
    spillMeasures: [
      'Zündquellen ausschalten, Kanalisation sichern, Stoffdatenblatt / Frachtpapiere sichern und Fachberater hinzuziehen.',
    ],
    firstAid: [
      'An frische Luft bringen, Haut/Augen spülen, Stoffname aus Frachtpapieren an Rettungsdienst übergeben.',
    ],
    decontamination: 'Dekon-Stufe I–II je nach Stoffangabe.',
    eriReference: 'ERI-Card 3-09 / 3-10',
  },
  {
    unNumber: '3257',
    adrCode: '99',
    adrClass: '9',
    classificationCode: 'M9',
    packingGroup: 'III',
    name: 'Erwärmter flüssiger Stoff, n.a.g. (z. B. heißes Bitumen)',
    aliases: ['Bitumen', 'Heißbitumen', 'Asphalt', 'Heißer Teer', 'Straßenbau'],
    dangerLabels: ['9'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'Vollständige Feuerschutzkleidung mit Gesichtsschutz / Visier und PA bei Dämpfen.',
    hazards: [
      'Transporttemperatur oft 150–250 °C – Gefahr schwerster thermischer Verbrennungen!',
      'Wasserkontakt mit heißem Bitumen führt zu schlagartiger Dampfbildung und Verspritzen (Überkochgefahr)!',
    ],
    firefightingMeasures: [
      'Schaum, Pulver oder CO₂; NIEMALS Wasser in heißen Tank oder direkt in flüssiges Bitumen geben!',
      'Ausgelaufenes Bitumen abkühlen und erstarren lassen.',
    ],
    spillMeasures: [
      'Bereich absperren, Kanalisation mit Sand/Erde schützen, Stoff erstarren lassen (nicht mit Wasser abspritzen).',
    ],
    firstAid: [
      'Bei Hautkontakt sofort mit viel kühlem Wasser kühlen – erstarrtes Bitumen NICHT von der Haut abreißen! Sofort Notarzt.',
    ],
    decontamination: 'Dekon-Stufe I (technische Reinigung erst nach Abkühlung).',
    eriReference: 'ERI-Card 9-05',
  },

  // ===================== KLASSE 2: GASE =====================
  {
    unNumber: '1965',
    adrCode: '23',
    adrClass: '2',
    classificationCode: '2F',
    packingGroup: '—',
    name: 'Kohlenwasserstoffgas, Gemisch, verflüssigt (Flüssiggas / Propan-Butan)',
    aliases: ['Flüssiggas', 'LPG', 'Propan', 'Butan', 'Autogas', 'Gasflasche', 'Gastank'],
    dangerLabels: ['2.1'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 100 m (bei Tankbrand / BLEVE-Gefahr 300–500 m!)',
    ppe: 'Vollständige Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Extrem entzündbares Gas! Schwerer als Luft – sammelt sich in Kellern, Gräben, Senken und Kanälen.',
      'Bei Erwärmung von Druckbehältern droht Zerknall / BLEVE (Feuerball und Trümmerflug über hunderte Meter)!',
      'Austretendes Flüssiggas verursacht schwere Kälteverbrennungen (Erfrierungen).',
    ],
    firefightingMeasures: [
      'Ausströmendes brennendes Gas NICHT löschen, solange Gaszufuhr nicht abgesperrt werden kann (sonst Explosionsgefahr)!',
      'Beflammte Tanks aus sicherer Deckung (Werfer / unbemannte Monitore) massiv mit Wasser kühlen.',
      'Bei Abblasen des Sicherheitsventils und steigendem Geräuschpegel sofort Rückzug einleiten!',
    ],
    spillMeasures: [
      'Sofort alle Zündquellen beseitigen, großräumig in Windrichtung absperren und evakuieren.',
      'Gaswolke ggf. mit feinem Wassersprühstrahl (Hydroschild) niederschlagen/ablenken – keine Kanalisation fluten.',
      'Ex-Messungen in tief liegenden Bereichen durchführen; Fachfirma / Gasanlagen-Notdienst anfordern.',
    ],
    firstAid: [
      'An frische Luft bringen; bei Kälteverbrennungen Kleidung nicht abreißen, behutsam mit lauwarmem Wasser erwärmen.',
      'Bei Bewusstlosigkeit oder Erstickungssymptomen Sauerstoffgabe und sofort Notarzt.',
    ],
    decontamination: 'Keine spezielle Dekon erforderlich (auslüften im Freien).',
    eriReference: 'ERI-Card 2-06',
  },
  {
    unNumber: '1978',
    adrCode: '23',
    adrClass: '2',
    classificationCode: '2F',
    packingGroup: '—',
    name: 'Propan',
    aliases: ['Propangas', 'Flüssiggas', 'Heizgas', 'Gasflasche'],
    dangerLabels: ['2.1'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 100 m (bei Tankbrand 300 m)',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Hoch entzündbares Gas, schwerer als Luft, Explosionsgefahr in Senken und Gebäuden.',
      'Zerknall-/BLEVE-Gefahr bei Beflammung von Flaschen und Behältern.',
      'Kälteverbrennungen bei Kontakt mit flüssiger Phase.',
    ],
    firefightingMeasures: [
      'Nur löschen, wenn Gaszufuhr sicher geschlossen werden kann. Behälter massiv aus Deckung kühlen.',
    ],
    spillMeasures: [
      'Zündquellen ausschließen, weiträumig absperren, Gaswolke mit Sprühstrahl lenken, Ex-Messungen durchführen.',
    ],
    firstAid: [
      'Frische Luft, Erfrierungen vorsichtig versorgen, Rettungsdienst.',
    ],
    decontamination: 'Auslüften im Freien.',
    eriReference: 'ERI-Card 2-06',
  },
  {
    unNumber: '1001',
    adrCode: '239',
    adrClass: '2',
    classificationCode: '4F',
    packingGroup: '—',
    name: 'Acetylen, gelöst',
    aliases: ['Azetylen', 'Schweißgas', 'Gasflasche', 'Kastanienbraune Flasche'],
    dangerLabels: ['2.1'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 100–300 m bei erwärmter Flasche!',
    ppe: 'Feuerschutzkleidung, PA, Wärmebildkamera zur Temperaturkontrolle aus sicherer Deckung.',
    hazards: [
      'Extrem weiter Explosionsbereich (2,3–82 Vol.-%) – zündet schon bei kleinsten Funken!',
      'ACHTUNG: Auch OHNE äußeren Brand kann in der Flasche eine exotherme Zersetzung (Zerfall) weiterlaufen → plötzlicher Flaschenzerknall!',
      'Erwärmte Acetylenflaschen müssen mindestens 24 Stunden aus Deckung gekühlt und überwacht werden.',
    ],
    firefightingMeasures: [
      'Aus sicherer Deckung (Werfer / Bodenmonitor) dauerhaft mit Wasser kühlen.',
      'Flasche nicht bewegen oder umstoßen, wenn Erwärmung/Zersetzung vermutet wird!',
      'Regelmäßige Temperaturkontrolle (Benetzungsprobe / Wärmebildkamera) über mind. 24 Std. nach Abkühlung.',
    ],
    spillMeasures: [
      'Zündquellen ausschließen, Bereich weiträumig räumen, Polizei für Absperrung hinzuziehen.',
    ],
    firstAid: [
      'Frische Luft, bei Einatmen größerer Mengen ärztliche Kontrolle.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-01',
  },
  {
    unNumber: '1005',
    adrCode: '268',
    adrClass: '2',
    classificationCode: '2TC',
    packingGroup: '—',
    name: 'Ammoniak, wasserfrei',
    aliases: ['NH3', 'Kältemittel R717', 'Kühlhaus', 'Landwirtschaft', 'Düngergas'],
    dangerLabels: ['2.3', '8', 'Umwelt'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 100–300 m (in Windrichtung deutlich weiter, Warnung Bevölkerung!)',
    ppe: 'Zwingend Chemikalienschutzanzug (CSA Form 3) + PA im Gefahrenbereich! Normale Feuerschutzkleidung schützt NICHT vor Ammoniak-Dämpfen.',
    hazards: [
      'Giftiges UND stark ätzendes Gas mit stechendem Geruch – schwere Verätzungen an Augen, Haut und Lunge!',
      'Bildet mit Luftfeuchtigkeit dichte weiße Nebelwolken, die anfangs am Boden bleiben können.',
      'In hohen Konzentrationen (15–28 Vol.-%) in geschlossenen Räumen zündfähig; sehr giftig für Wasserorganismen.',
    ],
    firefightingMeasures: [
      'Gasaustritt nach Möglichkeit unter CSA absperren; Behälter aus Deckung kühlen.',
      'Gaswolken lassen sich mit feinem Wassersprühstrahl sehr wirksam niederschlagen – Achtung: entstehendes Ammoniakwasser ist ätzend und stark gewässergefährdend → zwingend auffangen!',
    ],
    spillMeasures: [
      'Sofort Bevölkerung in Windrichtung warnen (Fenster/Türen schließen, Lüftungen aus), großräumig absperren.',
      'Gefahrgutzug, Messkomponente und Dekon-Zug sofort nachfordern.',
      'Kontaminiertes Niederschlags-Wasser vor Kanalisation und Gewässern zurückhalten.',
    ],
    firstAid: [
      'Verletzte sofort aus Gefahrenbereich retten, Kleidung entfernen, Augen und Haut mind. 15 Min. mit viel Wasser spülen.',
      'Bei Einatmen ruhig lagern, Sauerstoffgabe, sofort Notarzt (Gefahr Lungenödem auch zeitverzögert!).',
    ],
    decontamination: 'Dekon-Stufe II–III (vollständiger Dekon-Platz für CSA-Trupps und Verletzte).',
    eriReference: 'ERI-Card 2-37',
  },
  {
    unNumber: '1049',
    adrCode: '23',
    adrClass: '2',
    classificationCode: '1F',
    packingGroup: '—',
    name: 'Wasserstoff, verdichtet',
    aliases: ['H2', 'Brennstoffzelle', 'Wasserstoff-LKW', 'Wasserstoff-PKW', 'Gasflaschenbündel'],
    dangerLabels: ['2.1'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 100 m (bei Trailer / Drucktank 200–300 m)',
    ppe: 'Feuerschutzkleidung, PA, Wärmebildkamera (Flamme unsichtbar!), H2-fähiges Messgerät.',
    hazards: [
      'Extrem leicht entzündbar (4–75 Vol.-%) mit minimaler Zündenergie – entzündet sich oft spontan beim Ausströmen!',
      'Brennt mit nahezu unsichtbarer Flamme und sehr hoher Strahlungshitze – Wärmebildkamera einsetzen!',
      'Deutlich leichter als Luft – steigt rasch nach oben und sammelt sich unter Hallendächern/Brücken.',
    ],
    firefightingMeasures: [
      'Brennende Stichflamme NICHT löschen, solange Ausströmen nicht abgestellt werden kann (Explosionsgefahr)!',
      'Umgebung und Nachbarbehälter kühlen; bei H2-Fahrzeugen Abblasrichtung des Sicherheitsventils (TPRD) beachten.',
    ],
    spillMeasures: [
      'Zündquellen beseitigen, für maximale Belüftung nach oben sorgen (Dachluken/Tore öffnen), weiträumig absperren.',
    ],
    firstAid: [
      'Bei Verbrennungen oder Erstickungsgefahr in geschlossenen Räumen sofort an frische Luft und Rettungsdienst.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-05',
  },
  {
    unNumber: '1072',
    adrCode: '25',
    adrClass: '2',
    classificationCode: '1O',
    packingGroup: '—',
    name: 'Sauerstoff, verdichtet',
    aliases: ['O2', 'Medizinischer Sauerstoff', 'Schweißgas', 'Sauerstoffflasche'],
    dangerLabels: ['2.2', '5.1'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'Saubere, öl- und fettfreie Feuerschutzkleidung, PA bei Brand.',
    hazards: [
      'Stark brandfördernd! Selbst normal schwer brennbare Materialien (Kleidung, Öl, Fett) entzünden sich heftig und brennen explosionsartig ab.',
      'Reichert sich in Kleidung und geschlossenen Räumen an – nach Austritt Kleidung mind. 15 Min. im Freien auslüften!',
    ],
    firefightingMeasures: [
      'Zufuhr absperren, Umgebung mit viel Wasser kühlen. Keine Fette/Öle an Armaturen.',
    ],
    spillMeasures: [
      'Zündquellen und brennbare Stoffe entfernen, Räume gründlich lüften, O2-Konzentration messen.',
    ],
    firstAid: [
      'Bei Brandverletzungen sofort kühlen und Notarzt alarmieren.',
    ],
    decontamination: 'Kleidung im Freien gut auslüften (Brandgefahr bei Funken/Zigaretten!).',
    eriReference: 'ERI-Card 2-12',
  },
  {
    unNumber: '1013',
    adrCode: '20',
    adrClass: '2',
    classificationCode: '2A',
    packingGroup: '—',
    name: 'Kohlendioxid (CO₂)',
    aliases: ['CO2', 'Kohlensäure', 'Trockeneis', 'Löschanlage', 'Getränkegas'],
    dangerLabels: ['2.2'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m (Keller / Schächte sofort räumen)',
    ppe: 'Zwingend PA beim Betreten von Kellern, Gruben oder geschlossenen Räumen (Filtergeräte sind WIRKUNGSLOS!).',
    hazards: [
      'Geruchlos und unsichtbar – 1,5-mal schwerer als Luft → sammelt sich am Boden, in Kellern und Schächten!',
      'Verdrängt Sauerstoff und wirkt ab ca. 8 Vol.-% rasch bewusstlosmachend / tödlich erstickend!',
      'Austretendes flüssiges CO₂ verursacht schwere Kälteverbrennungen (Kohlensäureschnee ca. -78 °C).',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Behälter im Brandfall aus Deckung kühlen (Berstgefahr durch Druckanstieg).',
    ],
    spillMeasures: [
      'Tiefliegende Räume sofort räumen und nur unter PA betreten; mit Hochleistungslüfter belüften und freimessen (O₂ / CO₂).',
    ],
    firstAid: [
      'Sofort unter PA aus Gefahrenbereich retten, Sauerstoffgabe / Wiederbelebung einleiten, Notarzt.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-08',
  },
  {
    unNumber: '1977',
    adrCode: '22',
    adrClass: '2',
    classificationCode: '3A',
    packingGroup: '—',
    name: 'Stickstoff, tiefgekühlt flüssig',
    aliases: ['Flüssigstickstoff', 'LN2', 'N2', 'Kryotank'],
    dangerLabels: ['2.2'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA in geschlossenen Räumen / Nebelwolken, Kälteschutzhandschuhe, Gesichtsschutz.',
    hazards: [
      'Extrem tiefkalt (-196 °C) – sofortige schwere Erfrierungen bei Hautkontakt; macht Metalle und Reifen spröde.',
      'Verdampft zum 700-fachen Gasvolumen und verdrängt Sauerstoff → akute Erstickungsgefahr ohne Vorwarnung!',
      'Bildet dichte weiße Sichtbehinderungs-Nebel auf Fahrbahnen.',
    ],
    firefightingMeasures: [
      'Nicht brennbar; KEIN Wasser direkt auf Sicherheitsventile oder flüssigen Stickstoff spritzen (Vereisung / beschleunigte Verdampfung!).',
    ],
    spillMeasures: [
      'Bereich absperren, Nebelwolke nicht ohne PA betreten, natürlich verdampfen lassen, Verkehr auf A20/B103 vor Sichtbehinderung schützen.',
    ],
    firstAid: [
      'Bei Sauerstoffmangel sofort frische Luft/O₂; Erfrierungen vorsichtig erwärmen, Notarzt.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-09',
  },
  {
    unNumber: '1971',
    adrCode: '23',
    adrClass: '2',
    classificationCode: '1F',
    packingGroup: '—',
    name: 'Methan, verdichtet / Erdgas (CNG)',
    aliases: ['Erdgas', 'CNG', 'Biogas', 'Methan', 'Gasbus', 'Erdgasfahrzeug'],
    dangerLabels: ['2.1'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 100 m (bei Fahrzeug-/Tankbrand 200 m)',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Leicht entzündbares Gas; leichter als Luft (steigt auf, sammelt sich unter Dächern/Decken).',
      'Hoher Speicherdruck (ca. 200 bar in CNG-Fahrzeugen) – Zerknallgefahr bei beschädigten oder beflammten Tanks.',
    ],
    firefightingMeasures: [
      'Ausströmende Gasflamme nicht löschen, bevor Absperrung möglich ist; Druckbehälter aus Deckung kühlen.',
    ],
    spillMeasures: [
      'Zündquellen ausschalten, weiträumig absperren, Gebäude gut nach oben belüften, Gasversorger hinzuziehen.',
    ],
    firstAid: [
      'Frische Luft, bei Verbrennungen oder Atemnot Rettungsdienst.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-05',
  },
  {
    unNumber: '1972',
    adrCode: '223',
    adrClass: '2',
    classificationCode: '3F',
    packingGroup: '—',
    name: 'Erdgas, tiefgekühlt flüssig (LNG)',
    aliases: ['LNG', 'Flüssigerdgas', 'LNG-LKW', 'Kühl-Gas-LKW'],
    dangerLabels: ['2.1'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 100–300 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät, Kälteschutz.',
    hazards: [
      'Tiefkalt (-162 °C) UND extrem entzündbar! Kaltes Gas bleibt zunächst schwer am Boden (sichtbare Nebelwolke) und steigt erst nach Erwärmung auf.',
      'Kontakt mit Wasser beschleunigt die Verdampfung drastisch!',
    ],
    firefightingMeasures: [
      'KEIN Wasser direkt in flüssiges LNG geben! Nur Pulver oder Schwerschaum/Leichtschaum nach Fachvorgabe; angrenzende Bereiche schützen.',
      'Brennendes Gas nur nach Absperrung löschen; Abblasen der Sicherheitsventile überwachen.',
    ],
    spillMeasures: [
      'Großräumig absperren (mind. 100–300 m), alle Zündquellen entfernen, Gefahrgutzug und Fachberater anfordern.',
    ],
    firstAid: [
      'Frische Luft, Kälteverbrennungen vorsichtig behandeln, Notarzt.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-07',
  },
  {
    unNumber: '1950',
    adrCode: '23',
    adrClass: '2',
    classificationCode: '5F',
    packingGroup: '—',
    name: 'Druckgaspackungen (Aerosole / Spraydosen)',
    aliases: ['Spraydosen', 'Deo', 'Bauschaum', 'Lackspray', 'Aerosol'],
    dangerLabels: ['2.1'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50–100 m (Trümmerflug!)',
    ppe: 'Vollständige Feuerschutzkleidung mit Visier, PA.',
    hazards: [
      'Im Brandfall zerknallen Spraydosen raketenartig (Flugweite bis 100 m!) und erzeugen plötzliche Stichflammen.',
      'Meist brennbare Treibgase (Propan/Butan) enthalten.',
    ],
    firefightingMeasures: [
      'Angriff nur aus Deckung! Mit viel Wassersprühstrahl kühlen und Schaum zum Ablöschen von Lachen einsetzen.',
    ],
    spillMeasures: [
      'Zündquellen fernhalten, beschädigte Dosen sichern und belüftet zwischenlagern.',
    ],
    firstAid: [
      'Frische Luft, Splitter- oder Brandverletzungen medizinisch versorgen.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 2-06',
  },
  {
    unNumber: '1017',
    adrCode: '265',
    adrClass: '2',
    classificationCode: '2TOC',
    packingGroup: '—',
    name: 'Chlor (z. B. Wasserwerk / Schwimmbad)',
    aliases: ['Chlorgas', 'Cl2', 'Wasseraufbereitung', 'Schwimmbad'],
    dangerLabels: ['2.3', '5.1', '8', 'Umwelt'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 150–500 m in Windrichtung (sofort Bevölkerung warnen!)',
    ppe: 'Zwingend Chemikalienschutzanzug (CSA Form 3) + PA! Normale Einsatzkleidung reicht NICHT aus.',
    hazards: [
      'Sehr giftiges, stark ätzendes und brandförderndes gelbgrünes Gas – 2,5-mal schwerer als Luft!',
      'Sammelt sich in Senken, Kellern und Bodennähe; verursacht schwerste Atemwegs- und Augenschäden (Lungenödem).',
      'Reagiert mit Wasser zu korrosiven Säuren – undichte Flaschenventile NIEMALS mit Wasser anspritzen (Korrosion vergrößert Leck!).',
    ],
    firefightingMeasures: [
      'Selbst nicht brennbar, aber stark brandfördernd. Umgebungsbrände mit Wasser bekämpfen, jedoch KEIN Wasser auf Leckstellen richten.',
      'Chlorgaswolken nur bei Großaustritt mit Sprühstrahl/Hydroschild gezielt ablenken (Abwasser sauer/gewässergefährdend).',
    ],
    spillMeasures: [
      'Sofort weiträumig absperren und Bevölkerung warnen (NINA/Warnung: Fenster/Türen schließen, obere Stockwerke aufsuchen!).',
      'Unverzüglich Gefahrgutzug, Fachberater Chemie und Rettungsdienst (MANV-Komponente) nachfordern.',
    ],
    firstAid: [
      'Betroffene sofort aus Gefahrenzone retten, ruhig und mit erhöhtem Oberkörper lagern, Sauerstoffgabe, sofort Notarzt (auch bei zunächst geringen Beschwerden!).',
      'Augen und Haut ausgiebig mit Wasser spülen.',
    ],
    decontamination: 'Dekon-Stufe III (vollständige Dekon für CSA-Trupps und Verletzte).',
    eriReference: 'ERI-Card 2-36',
  },

  // ===================== KLASSE 8: SÄUREN & LAUGEN =====================
  {
    unNumber: '1789',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C1',
    packingGroup: 'II / III',
    name: 'Chlorwasserstoffsäure (Salzsäure)',
    aliases: ['Salzsäure', 'HCl', 'Säure', 'Reinigungssäure'],
    dangerLabels: ['8'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA und Chemikalienschutzanzug (CSA) bzw. flüssigkeitsdichter Säureschutzanzug.',
    hazards: [
      'Stark ätzende Säure; bildet an der Luft stechende, ätzende Chlorwasserstoff-Nebel.',
      'Reagiert mit unedlen Metallen unter Bildung von brennbarem Wasserstoffgas!',
      'Reagiert mit Bleichlaugen (Hypochlorit) unter Freisetzung giftiger Gase – strikt getrennt halten!',
    ],
    firefightingMeasures: [
      'Nicht brennbar; bei Umgebungsbrand Behälter kühlen und Säurenebel mit feinem Sprühstrahl niederschlagen (Abwasser auffangen!).',
    ],
    spillMeasures: [
      'Kanalisation abdichten, Säure mit säurebeständigem Bindemittel eindämmen und in geeignete Kunststoffbehälter umpumpen.',
      'Nicht unkontrolliert mit Wasser verdünnen, bevor Rückhaltung sichergestellt ist.',
    ],
    firstAid: [
      'Kontaminierte Kleidung sofort entfernen; Haut und Augen mind. 15 Min. mit viel Wasser spülen.',
      'Bei Einatmen von Dämpfen sofort Sauerstoffgabe und Notarzt (Lungenödemgefahr).',
    ],
    decontamination: 'Dekon-Stufe II–III (Abspülen mit viel Wasser am Dekon-Platz).',
    eriReference: 'ERI-Card 8-08',
  },
  {
    unNumber: '1830',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C1',
    packingGroup: 'II',
    name: 'Schwefelsäure (> 51 %)',
    aliases: ['Batteriesäure', 'H2SO4', 'Akkusäure', 'Säure'],
    dangerLabels: ['8'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA und Chemikalienschutzanzug (CSA Form 3).',
    hazards: [
      'Schwerst ätzend – zerstört organisches Gewebe und Kleidung sofort!',
      'ACHTUNG: Wasserzugabe in konzentrierte Schwefelsäure führt zu extremer Hitzeentwicklung und heftigem Verspritzen!',
      'Reagiert mit Metallen unter Bildung von Wasserstoff (Explosionsgefahr).',
    ],
    firefightingMeasures: [
      'Selbst nicht brennbar; bei Umgebungsbrand KEIN Wasser in offene Säurebehälter gelangen lassen! Pulver oder CO₂ bevorzugen.',
    ],
    spillMeasures: [
      'Mit trockenem, inertem Bindemittel (Sand / Spezialbinder) eindämmen, Kanalisation schützen, Gefahrgutzug zum Umpumpen anfordern.',
    ],
    firstAid: [
      'Benetzte Kleidung sofort ausziehen; Säure zunächst vorsichtig abtupfen, dann sofort mit SEHR VIEL Wasser mind. 15 Min. spülen! Sofort Notarzt.',
    ],
    decontamination: 'Dekon-Stufe II–III (mit viel Wasser spülen, Abwasser auffangen).',
    eriReference: 'ERI-Card 8-08',
  },
  {
    unNumber: '1824',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C5',
    packingGroup: 'II / III',
    name: 'Natriumhydroxidlösung (Natronlauge)',
    aliases: ['Natronlauge', 'NaOH', 'Ätznatronlösung', 'Lauge', 'Rohrreiniger', 'Molkerei'],
    dangerLabels: ['8'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA, flüssigkeitsdichter Chemikalienschutz (CSA / Spritzschutz) und dicht schließender Augenschutz.',
    hazards: [
      'Stark ätzende Lauge – verursacht besonders tiefe Gewebe- und Erblindungsschäden an Augen!',
      'Bildet extrem rutschige („seifige“) Flächen auf Fahrbahnen.',
      'Reagiert mit Aluminium/Zink unter Bildung von brennbarem Wasserstoffgas; reagiert heftig mit Säuren.',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Löschmaßnahmen auf Umgebungsbrand abstimmen, Lauge nicht mit Löschwasser verschleppen.',
    ],
    spillMeasures: [
      'Kanalisation und Gewässer sofort abdichten (starker pH-Anstieg tötet Fische!), mit geeignetem Bindemittel eindämmen und absaugen lassen.',
    ],
    firstAid: [
      'Bei Augen- oder Hautkontakt sofort und anhaltend (mind. 15–20 Min.) mit viel Wasser spülen – höchste Dringlichkeit für Notarzt / Augenklinik!',
    ],
    decontamination: 'Dekon-Stufe II (ausgiebiges Abspülen, pH-Kontrolle).',
    eriReference: 'ERI-Card 8-09',
  },
  {
    unNumber: '1791',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C9',
    packingGroup: 'II / III',
    name: 'Hypochloritlösung (Chlorbleichlauge)',
    aliases: ['Chlorbleichlauge', 'Natriumhypochlorit', 'Bleichlauge', 'Schwimmbadchlor', 'Desinfektion'],
    dangerLabels: ['8', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA, flüssigkeitsdichter Chemikalienschutz (CSA / Spritzschutz).',
    hazards: [
      'Ätzend und stark gewässergefährdend.',
      'ACHTUNG: Bei Kontakt mit Säuren (z. B. Salzsäure, Reiniger) entsteht sofort giftiges Chlorgas!',
    ],
    firefightingMeasures: [
      'Nicht brennbar; erwärmte Gebinde kühlen (Druckaufbau durch Sauerstoffabspaltung).',
    ],
    spillMeasures: [
      'Strikt von Säuren fernhalten! Kanalisation abdichten, auffangen und Fachfirma/Gefahrgutzug anfordern.',
    ],
    firstAid: [
      'Haut/Augen mind. 15 Min. spülen; bei Verdacht auf Chlorgasbildung sofort frische Luft, O₂ und Notarzt.',
    ],
    decontamination: 'Dekon-Stufe II.',
    eriReference: 'ERI-Card 8-09',
  },
  {
    unNumber: '2031',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'CO1',
    packingGroup: 'II',
    name: 'Salpetersäure',
    aliases: ['HNO3', 'Säure', 'Scheidewasser', 'Nitrose Gase'],
    dangerLabels: ['8', '5.1'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 100 m',
    ppe: 'Zwingend PA und CSA Form 3!',
    hazards: [
      'Stark ätzend UND stark oxidierend (kann brennbare Materialien wie Holz, Stroh, Öl entzünden!).',
      'Entwickelt beim Austritt oder Kontakt mit Metallen/organischem Material braunrote, hochgiftige nitrose Gase (verzögertes Lungenödem!).',
    ],
    firefightingMeasures: [
      'Mit viel Wassersprühstrahl kühlen und nitrose Gase niederschlagen; keine organischen Bindemittel (kein Sägemehl / Torf – Brandgefahr!).',
    ],
    spillMeasures: [
      'Nur mit mineralischem/inertem Bindemittel (Sand/Kieselgur) eindämmen! Großräumig absperren und Gefahrgutzug nachfordern.',
    ],
    firstAid: [
      'Sofortige Spülung bei Haut-/Augenkontakt; nach Einatmen zwingend sofort Notarzt & Kliniküberwachung (Lungenödem oft erst nach Stunden!).',
    ],
    decontamination: 'Dekon-Stufe III.',
    eriReference: 'ERI-Card 8-13',
  },
  {
    unNumber: '2672',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C5',
    packingGroup: 'III',
    name: 'Ammoniaklösung (10–35 %)',
    aliases: ['Salmiakgeist', 'Ammoniakwasser', 'NH4OH', 'Düngerlösung'],
    dangerLabels: ['8', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA und flüssigkeitsdichter Chemikalienschutz (CSA).',
    hazards: [
      'Ätzende Lösung – gast bei Erwärmung stechendes, ätzendes Ammoniakgas aus!',
      'Sehr giftig für Wasserorganismen.',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Dämpfe mit Wassersprühstrahl niederschlagen und Abwasser auffangen.',
    ],
    spillMeasures: [
      'Kanalisation abdichten, Flüssigkeit auffangen/binden, Anwohner bei Geruchsbelästigung warnen.',
    ],
    firstAid: [
      'Frische Luft, Augen/Haut 15 Min. mit Wasser spülen, ärztliche Abklärung.',
    ],
    decontamination: 'Dekon-Stufe II.',
    eriReference: 'ERI-Card 8-09',
  },
  {
    unNumber: '1805',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C1',
    packingGroup: 'III',
    name: 'Phosphorsäure, Lösung',
    aliases: ['H3PO4', 'Rostumwandler', 'Lebensmittelsäure', 'Säure'],
    dangerLabels: ['8'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA bei Brand/Nebel, Säureschutzkleidung, Schutzbrille und säurefeste Handschuhe.',
    hazards: [
      'Ätzend auf Haut, Augen und Metalle (Wasserstoffbildung bei Metallkontakt möglich).',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Löschmaßnahmen auf Umgebung abstimmen, Ablaufwasser auffangen.',
    ],
    spillMeasures: [
      'Kanalisation sichern, mit mineralischem Bindemittel aufnehmen oder umpumpen.',
    ],
    firstAid: [
      'Haut/Augen mind. 15 Min. spülen, kontaminierte Kleidung ablegen.',
    ],
    decontamination: 'Dekon-Stufe I–II.',
    eriReference: 'ERI-Card 8-08',
  },
  {
    unNumber: '2794',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C11',
    packingGroup: '—',
    name: 'Batterien, nass, gefüllt mit Säure (Bleiakkumulatoren)',
    aliases: ['Autobatterie', 'Starterbatterie', 'Bleiakku', 'Staplerbatterie'],
    dangerLabels: ['8'],
    state: 'Batterie / Artikel',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 30–50 m',
    ppe: 'Feuerschutzkleidung, PA bei Brand, säurefeste Handschuhe und Gesichtsschutz.',
    hazards: [
      'Enthalten ätzende Schwefelsäure sowie elektrische Kurzschlussgefahr.',
      'Beim Laden oder Erhitzen kann explosives Knallgas (Wasserstoff) entstehen.',
    ],
    firefightingMeasures: [
      'CO₂, Pulver oder Wassersprühstrahl (elektrische Spannung beachten); bei Brand Rauchgase meiden (PA).',
    ],
    spillMeasures: [
      'Auslaufende Batteriesäure mit trockenem Bindemittel aufnehmen, beschädigte Akkus in säurefeste Wannen legen.',
    ],
    firstAid: [
      'Säurespritzer sofort mit viel Wasser spülen, Augenarzt/Notarzt.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 8-08',
  },
  {
    unNumber: '3264',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C1',
    packingGroup: 'I / II / III',
    name: 'Ätzender saurer anorganischer flüssiger Stoff, n.a.g.',
    aliases: ['Säuregemisch', 'Industriereiniger sauer', 'Beize'],
    dangerLabels: ['8'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA und Chemikalienschutzanzug (CSA). Beförderungspapiere für genaue Säureart prüfen!',
    hazards: [
      'Stark ätzend auf Haut, Augen und Atemwege; genaue Gefahren den Frachtpapieren entnehmen.',
    ],
    firefightingMeasures: [
      'Meist nicht brennbar; Behälter kühlen, Wasser nicht unkontrolliert in offene Säurebehälter bringen.',
    ],
    spillMeasures: [
      'Kanalisation abdichten, mit säurefestem Bindemittel eindämmen, Gefahrgutzug anfordern.',
    ],
    firstAid: [
      'Sofort 15 Min. spülen, Stoffbezeichnung aus Papieren an Rettungsdienst übergeben.',
    ],
    decontamination: 'Dekon-Stufe II–III.',
    eriReference: 'ERI-Card 8-08',
  },
  {
    unNumber: '3266',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C5',
    packingGroup: 'I / II / III',
    name: 'Ätzender basischer anorganischer flüssiger Stoff, n.a.g.',
    aliases: ['Laugengemisch', 'Alkalireiniger', 'Industriereiniger basisch'],
    dangerLabels: ['8'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'PA und flüssigkeitsdichter Chemikalienschutz (CSA).',
    hazards: [
      'Stark ätzende Lauge, schwere Augenschäden, starke Rutschgefahr.',
    ],
    firefightingMeasures: [
      'Löschmaßnahmen auf Umgebungsbrand abstimmen, kontaminiertes Löschwasser zurückhalten.',
    ],
    spillMeasures: [
      'Kanalisation schützen, mit Bindemittel aufnehmen oder umpumpen.',
    ],
    firstAid: [
      'Haut/Augen sofort mind. 15–20 Min. mit viel Wasser spülen, Notarzt.',
    ],
    decontamination: 'Dekon-Stufe II.',
    eriReference: 'ERI-Card 8-09',
  },

  // ===================== KLASSE 5.1: OXIDIERENDE STOFFE & DÜNGER =====================
  {
    unNumber: '2014',
    adrCode: '58',
    adrClass: '5.1',
    classificationCode: 'OC1',
    packingGroup: 'II',
    name: 'Wasserstoffperoxid, wässrige Lösung (20–60 %)',
    aliases: ['H2O2', 'Peroxid', 'Bleichmittel', 'Desinfektionsmittel'],
    dangerLabels: ['5.1', '8'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 100 m',
    ppe: 'PA, flüssigkeitsdichter Chemikalienschutz (CSA) – KEINE organische/verschmutzte Kleidung!',
    hazards: [
      'Stark oxidierend UND ätzend! Kontakt mit brennbaren Stoffen (Holz, Kleidung, Öl, Sägemehl) kann zu sofortiger Selbstentzündung führen!',
      'Zersetzt sich bei Erwärmung oder Verunreinigung unter starker Sauerstoff- und Wärmeentwicklung (Behälterberstgefahr!).',
    ],
    firefightingMeasures: [
      'Mit SEHR VIEL Wasser verdünnen und Behälter intensiv aus Deckung kühlen! Kein Pulver oder organischen Schaum verwenden.',
    ],
    spillMeasures: [
      'Niemals mit Sägemehl oder organischem Bindemittel aufnehmen (Entzündungsgefahr)! Nur mit viel Wasser verdünnen (Umweltbehörde einbinden) oder mineralisch eindämmen.',
    ],
    firstAid: [
      'Kleidung sofort ausziehen (Selbstentzündungsgefahr beim Trocknen!), Haut/Augen 15 Min. mit viel Wasser spülen.',
    ],
    decontamination: 'Dekon-Stufe II (sofort mit viel Wasser abspülen).',
    eriReference: 'ERI-Card 5-04',
  },
  {
    unNumber: '2067',
    adrCode: '50',
    adrClass: '5.1',
    classificationCode: 'O2',
    packingGroup: 'III',
    name: 'Ammoniumnitrathaltige Düngemittel (Typ A / Agrartransport)',
    aliases: ['Dünger', 'Mineraldünger', 'Kalkammonsalpeter', 'Agrar', 'Landwirtschaft'],
    dangerLabels: ['5.1'],
    state: 'Fest',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 100 m (bei Brand / starker Erwärmung 300 m+!)',
    ppe: 'PA und vollständige Feuerschutzkleidung (toxische nitrose Gase bei thermischer Zersetzung!).',
    hazards: [
      'Brandfördernd – unterstützt Brände massiv und kann sich bei Erhitzung unter Bildung giftiger nitroser Gase zersetzen.',
      'Unter Einschluss und starker Hitzeeinwirkung (oder Kontamination mit Diesel/Öl) besteht Explosionsgefahr!',
    ],
    firefightingMeasures: [
      'Sofort mit MASSIVEM Wassereinsatz (Voll-/Sprühstrahl aus Deckung) kühlen und ablöschen – Schaum/CO₂/Pulver sind unwirksam!',
      'Gebäude/Laderäume öffnen, um Druckeinschluss zu verhindern; bei weißem/braunem Zersetzungsrauch sofort Abstand vergrößern und Bevölkerung warnen.',
    ],
    spillMeasures: [
      'Trocken zusammenkehren und strikt von Kraftstoffen, Ölen und brennbaren Materialien trennen.',
      'Eintrag in Gewässer verhindern (Eutrophierung / Fischsterben).',
    ],
    firstAid: [
      'Nach Einatmen von Brand-/Zersetzungsgasen zwingend Notarzt und klinische Überwachung (nitrose Gase!).',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 5-01',
  },
  {
    unNumber: '1942',
    adrCode: '50',
    adrClass: '5.1',
    classificationCode: 'O2',
    packingGroup: 'III',
    name: 'Ammoniumnitrat (technisch / Agrarhandel)',
    aliases: ['AN', 'Salpeter', 'Düngemittel'],
    dangerLabels: ['5.1'],
    state: 'Fest',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 100 m (bei Brand / Einschluss mind. 300–500 m evakuieren!)',
    ppe: 'PA und Feuerschutzkleidung; im Brandfall aus sicherer Deckung arbeiten.',
    hazards: [
      'Stark brandfördernder Feststoff; bildet bei Erhitzung giftige nitrose Gase.',
      'Bei Vollbrand, Einschluss oder Vermischung mit Kraftstoffen besteht erhebliche Explosionsgefahr!',
    ],
    firefightingMeasures: [
      'Ausschließlich mit großen Wassermengen aus sicherer Deckung fluten/kühlen; bei unkontrollierbarem Großbrand sofort vollständiger Rückzug und Evakuierung!',
    ],
    spillMeasures: [
      'Streng von brennbaren Flüssigkeiten/Ölen fernhalten, trocken aufnehmen und Fachberater hinzuziehen.',
    ],
    firstAid: [
      'Bei Rauchexposition sofort Sauerstoffgabe und ärztliche Überwachung.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 5-01',
  },

  // ===================== KLASSE 4 / 6 / 9: AKKUS, UMWELT, SONSTIGE =====================
  {
    unNumber: '3480',
    adrCode: '90',
    adrClass: '9',
    classificationCode: 'M4',
    packingGroup: '—',
    name: 'Lithium-Ionen-Batterien (lose / Speicher / Transport)',
    aliases: ['Lithium', 'Li-Ion', 'Akku', 'Batteriespeicher', 'PV-Speicher', 'E-Auto-Akku'],
    dangerLabels: ['9A'],
    state: 'Batterie / Artikel',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m (Rauchfahne meiden!)',
    ppe: 'Zwingend PA und vollständige Feuerschutzkleidung! Wärmebildkamera für Dauerüberwachung.',
    hazards: [
      'Thermisches Durchgehen (Thermal Runaway): Batteriezellen erzeugen selbst Sauerstoff und können nach Stunden/Tagen erneut durchzünden!',
      'Sehr giftige und ätzende Rauchgase (u. a. Fluorwasserstoff / Kohlenmonoxid) sowie Stichflammen.',
      'Hochvolt-Stromschlaggefahr bei beschädigten Großspeichern oder Fahrzeugakkus.',
    ],
    firefightingMeasures: [
      'Mit VIEL Wasser nachhaltig kühlen (Zellkühlung entscheidend); ggf. Netzmittel einsetzen. Sicherheitsabstand bei Hochvolt einhalten.',
      'Dauerhafte Temperaturüberwachung mit Wärmebildkamera – beschädigte Akkus in Wasser-Quarantänebehälter oder auf Quarantänefläche sichern.',
      'Kontaminiertes Löschwasser nach Möglichkeit auffangen (Schwermetalle / Fluoride).',
    ],
    spillMeasures: [
      'Auslaufenden Elektrolyten nicht berühren, mit Bindemittel aufnehmen, Kurzschlüsse vermeiden.',
      'Bei PV-Heimspeichern oder Großbatterien Fachkraft / Elektriker und Abschlepp-Quarantäne hinzuziehen.',
    ],
    firstAid: [
      'Bei Rauchgasinhalation sofort Frischluft, Sauerstoff und Notarzt (Hinweis „Batteriebrand / mögliche HF-Exposition“).',
    ],
    decontamination: 'Dekon-Stufe I–II (Schwarz-Weiß-Trennung wegen Ruß/Fluoriden sehr wichtig!).',
    eriReference: 'ERI-Card 9-01',
  },
  {
    unNumber: '3481',
    adrCode: '90',
    adrClass: '9',
    classificationCode: 'M4',
    packingGroup: '—',
    name: 'Lithium-Ionen-Batterien in Ausrüstungen / verpackt',
    aliases: ['E-Bike', 'Werkzeugakku', 'Elektronik', 'Lithium', 'Pedelec'],
    dangerLabels: ['9A'],
    state: 'Batterie / Artikel',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 30–50 m',
    ppe: 'PA und Feuerschutzkleidung, Wärmebildkamera.',
    hazards: [
      'Wiederentzündungsgefahr durch kettenartiges thermisches Durchgehen benachbarter Zellen.',
      'Toxische und ätzende Brandgase.',
    ],
    firefightingMeasures: [
      'Mit viel Wasser intensiv kühlen; kleinere brennende Akkus (z. B. E-Bike) nach Ablöschen im Freien in wassergefülltem Metallbehälter kühlen.',
    ],
    spillMeasures: [
      'Beschädigte Geräte im Freien auf nicht brennbarem Untergrund mit Abstand zu Gebäuden lagern.',
    ],
    firstAid: [
      'Frische Luft, bei Einatmen von Rauchgasen Rettungsdienst hinzuziehen.',
    ],
    decontamination: 'Dekon-Stufe I (Einsatzstellenhygiene).',
    eriReference: 'ERI-Card 9-01',
  },
  {
    unNumber: '3171',
    adrCode: '90',
    adrClass: '9',
    classificationCode: 'M11',
    packingGroup: '—',
    name: 'Batteriebetriebenes Fahrzeug (E-PKW / E-LKW / E-Bus)',
    aliases: ['Elektroauto', 'E-Auto', 'E-Fahrzeug', 'Hochvolt', 'Hybrid'],
    dangerLabels: ['9'],
    state: 'Batterie / Artikel',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA, vollständige Feuerschutzkleidung, Wärmebildkamera, Rettungskarte abrufen.',
    hazards: [
      'Hochvoltsystem (bis 800 V DC) – keine orangefarbenen Kabel durchtrennen!',
      'Bei beschädigter Traktionsbatterie Gefahr verzögerter Durchzündung (auch Stunden nach Unfall!).',
      'Stichflammen aus Druckentlastungsventilen im Unterboden und toxische Brandgase.',
    ],
    firefightingMeasures: [
      'Fahrzeug gegen Wegrollen sichern, Rettungskarte prüfen, Hochvolt-Trennstelle (falls sicher erreichbar) betätigen.',
      'Bei Batteriebrand gezielt mit viel Wasser (ggf. Löschlanze / Unterbodenkühlung) kühlen; Temperatur dauerhaft per WBK kontrollieren.',
    ],
    spillMeasures: [
      'Auslaufendes Kühlmittel / Elektrolyt binden; Bergeunternehmen mit Quarantäneplatz anfordern.',
    ],
    firstAid: [
      'Patientenrettung wie bei herkömmlichen PKW (Karosserie ist potentialfrei), bei Rauchentwicklung PA und sofortige Rettung.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'DGUV / E-Mobilität Merkblatt',
  },
  {
    unNumber: '3082',
    adrCode: '90',
    adrClass: '9',
    classificationCode: 'M6',
    packingGroup: 'III',
    name: 'Umweltgefährdender Stoff, flüssig, n.a.g.',
    aliases: ['Pflanzenschutzmittel', 'Herbizid', 'Harz', 'Altöl', 'Gewässergefährdend'],
    dangerLabels: ['9', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'Feuerschutzkleidung, PA bei Brand/Dämpfen, chemikalienbeständige Handschuhe.',
    hazards: [
      'Sehr giftig für Wasserorganismen mit langfristiger Wirkung – Eintrag in Warnow, Bäche, Gräben und Ostsee zwingend verhindern!',
      'Exakte Stoffdaten aus Beförderungspapieren prüfen.',
    ],
    firefightingMeasures: [
      'Schaum, Pulver oder Wassersprühstrahl – Löschwasser zwingend zurückhalten!',
    ],
    spillMeasures: [
      'Kanaleinläufe und Vorfluter sofort abdichten, mit Öl-/Chemikalienbindemittel eindämmen, Untere Wasserbehörde informieren.',
    ],
    firstAid: [
      'Haut/Augen spülen, Stoffname an Rettungsdienst melden.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 9-04',
  },
  {
    unNumber: '3077',
    adrCode: '90',
    adrClass: '9',
    classificationCode: 'M7',
    packingGroup: 'III',
    name: 'Umweltgefährdender Stoff, fest, n.a.g.',
    aliases: ['Granulat', 'Pflanzenschutz', 'Kupfersulfat', 'Feststoff umweltgefährdend'],
    dangerLabels: ['9', 'Umwelt'],
    state: 'Fest',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 30–50 m',
    ppe: 'Feuerschutzkleidung, FFP3 / PA gegen Stäube, Handschuhe.',
    hazards: [
      'Gewässer- und bodengefährdend; Staubbildung vermeiden.',
    ],
    firefightingMeasures: [
      'Wassersprühstrahl oder Schaum; Löschwasser unbedingt zurückhalten.',
    ],
    spillMeasures: [
      'Staubarm trocken aufnehmen, gegen Regen abdecken, Kanalisation sichern.',
    ],
    firstAid: [
      'Staub abspülen, Augen spülen, bei Einatmen Arzt konsultieren.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 9-04',
  },
  {
    unNumber: '2810',
    adrCode: '60',
    adrClass: '6.1',
    classificationCode: 'T1',
    packingGroup: 'I / II / III',
    name: 'Giftiger organischer flüssiger Stoff, n.a.g.',
    aliases: ['Giftstoff', 'Pflanzenschutzmittel flüssig', 'Pestizid', 'Chemikalie giftig'],
    dangerLabels: ['6.1'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 100 m',
    ppe: 'Zwingend PA und Chemikalienschutzanzug (CSA)! Frachtpapiere für genaue Stoffidentifikation sichern.',
    hazards: [
      'Lebensgefahr durch Einatmen, Hautkontakt oder Verschlucken!',
      'Im Brandfall hochgiftige Rauchgase und kontaminiertes Löschwasser.',
    ],
    firefightingMeasures: [
      'Nur mit PA/CSA arbeiten, Schaum/Sprühstrahl gezielt einsetzen, Löschwasser unbedingt auffangen.',
    ],
    spillMeasures: [
      'Sofort Gefahrgutzug und Fachberater Chemie anfordern, Bereich großräumig absperren, Kanalisation abdichten.',
    ],
    firstAid: [
      'Benetzte Kleidung sofort entfernen, gründlich spülen, sofort Notarzt mit Stoffbezeichnung aus Papieren!',
    ],
    decontamination: 'Dekon-Stufe III (vollständiger Dekon-Platz).',
    eriReference: 'ERI-Card 6-02',
  },
  {
    unNumber: '3291',
    adrCode: '606',
    adrClass: '6.2',
    classificationCode: 'I3',
    packingGroup: 'II',
    name: 'Klinischer Abfall, unspezifiziert, n.a.g.',
    aliases: ['Krankenhausabfall', 'Infektiöser Abfall', 'Medizinischer Abfall'],
    dangerLabels: ['6.2'],
    state: 'Fest',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'Infektionsschutzhandschuhe, FFP3 / PA, Einwegschutzanzug und Schutzbrille; Stichschutz beachten!',
    hazards: [
      'Infektionsgefahr durch Krankheitserreger sowie Stich- und Schnittgefahr (Kanülen/Skalpelle).',
    ],
    firefightingMeasures: [
      'Mit Wassersprühstrahl oder Schaum löschen; keinen Vollstrahl verwenden (Verwirbelung infektiösen Materials!).',
    ],
    spillMeasures: [
      'Nicht mit bloßen Händen berühren, Bereich absperren, Gesundheitsamt und zertifizierten Entsorger anfordern.',
    ],
    firstAid: [
      'Bei Stich- oder Hautkontakt sofort desinfizieren und Durchgangsarzt / Notaufnahme aufsuchen.',
    ],
    decontamination: 'Dekon-Stufe II (Desinfektion & sichere Verpackung der PSA).',
    eriReference: 'ERI-Card 6-10',
  },
  {
    unNumber: '1361',
    adrCode: '40',
    adrClass: '4.2',
    classificationCode: 'S2',
    packingGroup: 'II / III',
    name: 'Kohle / Aktivkohle / Grillkohle (selbstentzündlich)',
    aliases: ['Aktivkohle', 'Holzkohle', 'Ruß', 'Selbstentzündung', 'Containerbrand'],
    dangerLabels: ['4.2'],
    state: 'Fest',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA und Feuerschutzkleidung, Wärmebildkamera, CO-Messgerät.',
    hazards: [
      'Neigt zu unbemerkten Glimmbränden und Selbstentzündung (z. B. in LKW-Aufliegern/Containern).',
      'Hohe Kohlenmonoxid-Bildung (CO) in geschlossenen Laderäumen!',
    ],
    firefightingMeasures: [
      'Glimmnester auseinanderziehen und mit Netzmittelwasser gründlich ablöschen; mit Wärmebildkamera kontrollieren.',
    ],
    spillMeasures: [
      'Erwärmte Ladung im Freien abladen, verteilen und vollständig abkühlen lassen.',
    ],
    firstAid: [
      'Bei CO-/Rauchexposition sofort Frischluft, Sauerstoff und Rettungsdienst.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 4-03',
  },
  {
    unNumber: '2590',
    adrCode: '90',
    adrClass: '9',
    classificationCode: 'M1',
    packingGroup: 'III',
    name: 'Asbest, Chrysotil (z. B. Dachplatten / Baustellenfund)',
    aliases: ['Eternit', 'Wellasbest', 'Asbestzement', 'Faserstoff', 'Dachbrand'],
    dangerLabels: ['9'],
    state: 'Fest',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50–100 m (in Windrichtung bei Brand!)',
    ppe: 'Zwingend PA (oder mind. FFP3 + Einwegschutzanzug bei kalter Lage).',
    hazards: [
      'Bei Brand zerplatzen Asbestzementplatten lautstark und setzen krebserzeugende Fasern frei!',
      'Verschleppungsgefahr über kontaminierte Schutzkleidung und Geräte.',
    ],
    firefightingMeasures: [
      'Mit feinem Wassersprühstrahl arbeiten, um Fasern zu binden – keinen harten Vollstrahl auf intakte Platten richten!',
      'Anwohner in Windrichtung informieren (Fenster und Türen geschlossen halten).',
    ],
    spillMeasures: [
      'Bruchstücke feucht halten (nicht trocken kehren!), Fachfirma für Asbestsanierung und Umweltamt hinzuziehen.',
    ],
    firstAid: [
      'Bei Faserkontakt Kleidung feucht ausziehen, Haut abspülen, Exposition dokumentieren.',
    ],
    decontamination: 'Dekon-Stufe II (Einsatzkleidung feucht abspülen und luftdicht verpacken – nicht ausklopfen!).',
    eriReference: 'TRGS 519 / Feuerwehr-Merkblatt Asbest',
  },
  {
    unNumber: '1066',
    adrCode: '20',
    adrClass: '2',
    classificationCode: '1A',
    packingGroup: '—',
    name: 'Stickstoff, verdichtet',
    aliases: ['N2', 'Schutzgas', 'Druckgasflasche'],
    dangerLabels: ['2.2'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA in geschlossenen Räumen (Erstickungsgefahr ohne Geruch!), O₂-Messgerät.',
    hazards: [
      'Geruchloses, erstickendes Gas – verdrängt Sauerstoff in Räumen unbemerkt.',
      'Druckbehälter können bei Brandeinwirkung bersten.',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Druckflaschen im Brandfall kühlen und sichern.',
    ],
    spillMeasures: [
      'Räume nur unter PA betreten, massiv belüften und mit O₂-Messgerät freimessen.',
    ],
    firstAid: [
      'Sofort an frische Luft bringen, Sauerstoffgabe / Reanimation bei Bedarf, Notarzt.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-08',
  },
  {
    unNumber: '1006',
    adrCode: '20',
    adrClass: '2',
    classificationCode: '1A',
    packingGroup: '—',
    name: 'Argon, verdichtet (Schweißschutzgas)',
    aliases: ['Schutzgas', 'Schweißgas', 'Ar', 'Gasflasche'],
    dangerLabels: ['2.2'],
    state: 'Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 30–50 m',
    ppe: 'PA in geschlossenen/tiefliegenden Räumen, O₂-Messgerät.',
    hazards: [
      'Schwerer als Luft und völlig geruchlos – sammelt sich in Gruben und Kellern → akute Erstickungsgefahr!',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Flaschen bei Brandeinwirkung aus Deckung kühlen.',
    ],
    spillMeasures: [
      'Tiefliegende Bereiche räumen, mit Lüfter belüften, vor Betreten O₂-Gehalt messen.',
    ],
    firstAid: [
      'Frische Luft, Sauerstoffgabe, Rettungsdienst.',
    ],
    decontamination: 'Nicht erforderlich.',
    eriReference: 'ERI-Card 2-08',
  },
  {
    unNumber: '2790',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C3',
    packingGroup: 'II / III',
    name: 'Essigsäure, Lösung (> 10 %)',
    aliases: ['Essigsäure', 'Essigessenz', 'CH3COOH', 'Entkalker'],
    dangerLabels: ['8', '3 (bei >80 %)'],
    state: 'Flüssig',
    waterReaction: 'Wasserlöslich',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA und flüssigkeitsdichter Chemikalienschutz (CSA / Spritzschutz).',
    hazards: [
      'Stechend riechende, stark ätzende Säure; hochkonzentrierte Essigsäure (> 80 %) ist zusätzlich entzündbar!',
    ],
    firefightingMeasures: [
      'Alkoholbeständigen Schaum, Wassersprühstrahl oder Pulver einsetzen; Löschwasser zurückhalten.',
    ],
    spillMeasures: [
      'Kanalisation abdichten, mit säurebeständigem Bindemittel aufnehmen.',
    ],
    firstAid: [
      'Haut/Augen mind. 15 Min. spülen, frische Luft, ärztliche Versorgung.',
    ],
    decontamination: 'Dekon-Stufe II.',
    eriReference: 'ERI-Card 8-08',
  },
  {
    unNumber: '1307',
    adrCode: '30',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II / III',
    name: 'Xylole',
    aliases: ['Xylol', 'Dimethylbenzol', 'Lackverdünner', 'Lösemittel'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Entzündbare Flüssigkeit mit gesundheitsschädlichen, schwerer als Luft liegenden Dämpfen.',
      'Wassergefährdend – schwimmt auf Wasser.',
    ],
    firefightingMeasures: [
      'Schaum, Pulver oder CO₂; Behälter kühlen, keinen Vollstrahl direkt in Lache.',
    ],
    spillMeasures: [
      'Zündquellen ausschalten, Kanalisation abdichten, mit Schaum abdecken oder binden.',
    ],
    firstAid: [
      'Frische Luft, benetzte Kleidung ausziehen, Haut waschen, kein Erbrechen herbeiführen.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1863',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'I / II / III',
    name: 'Düsenkraftstoff (Flugturbinenkraftstoff)',
    aliases: ['Flugbenzin', 'Jet Fuel', 'Kerosin', 'Flughafen'],
    dangerLabels: ['3', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Leicht entzündbar, starke Wärmestrahlung und dichter schwarzer Rauch im Brandfall, stark wassergefährdend.',
    ],
    firefightingMeasures: [
      'AFFF-Schaum oder Pulver einsetzen, Tank aus Deckung kühlen, Löschwasser zurückhalten.',
    ],
    spillMeasures: [
      'Zündquellen beseitigen, Kanalisation und Gewässer sofort schützen, Schaumteppich präventiv auftragen.',
    ],
    firstAid: [
      'Frische Luft, Kleidung wechseln, Haut spülen, kein Erbrechen auslösen.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '1173',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'II',
    name: 'Ethylacetat',
    aliases: ['Essigsäureethylester', 'Essigester', 'Klebstoff', 'Lösemittel'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Leicht entzündbare Flüssigkeit (Flammpunkt -4 °C), Dämpfe schwerer als Luft, Explosionsgefahr.',
    ],
    firefightingMeasures: [
      'Alkoholbeständigen Schaum, Pulver oder CO₂; Behälter kühlen.',
    ],
    spillMeasures: [
      'Zündquellen fernhalten, Kanalisation abdichten, mit Bindemittel aufnehmen.',
    ],
    firstAid: [
      'Frische Luft, Augen 10 Min. spülen, Arzt bei Beschwerden.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-10',
  },
  {
    unNumber: '1823',
    adrCode: '80',
    adrClass: '8',
    classificationCode: 'C6',
    packingGroup: 'II',
    name: 'Natriumhydroxid, fest (Ätznatron)',
    aliases: ['Ätznatron', 'NaOH fest', 'Abflussreiniger', 'Schuppenlauge'],
    dangerLabels: ['8'],
    state: 'Fest',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50 m',
    ppe: 'PA / FFP3, Augenschutz, flüssigkeitsdichte Schutzkleidung.',
    hazards: [
      'Stark ätzender Feststoff – löst sich unter starker Wärmeentwicklung in Wasser zu stark ätzender Natronlauge!',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Wasser nicht unkontrolliert auf trockenes Granulat spritzen (Hitze- und Laugenbildung!).',
    ],
    spillMeasures: [
      'Trocken zusammenkehren (Staub vermeiden!), vor Regen schützen, Kanalisation sichern.',
    ],
    firstAid: [
      'Trockene Reste vorsichtig abbürsten, danach sofort und anhaltend mit viel Wasser spülen; Notarzt.',
    ],
    decontamination: 'Dekon-Stufe II.',
    eriReference: 'ERI-Card 8-09',
  },
  {
    unNumber: '1073',
    adrCode: '225',
    adrClass: '2',
    classificationCode: '3O',
    packingGroup: '—',
    name: 'Sauerstoff, tiefgekühlt flüssig (LOX)',
    aliases: ['Flüssigsauerstoff', 'LOX', 'Krankenhaustank', 'Kryotank'],
    dangerLabels: ['2.2', '5.1'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 100–200 m',
    ppe: 'Saubere, absolut öl- und fettfreie Schutzkleidung, PA, Kälteschutz.',
    hazards: [
      'Extrem brandfördernd UND tiefkalt (-183 °C)!',
      'ACHTUNG: Flüssigsauerstoff auf Asphalt, Öl oder brennbarem Boden bildet hochexplosive, stoßempfindliche Gemische – Asphaltflächen NICHT betreten oder befahren!',
    ],
    firefightingMeasures: [
      'KEIN Wasser auf Flüssigsauerstoff-Lachen oder Sicherheitsventile richten! Umgebung kühlen und Bereich räumen.',
    ],
    spillMeasures: [
      'Sofort weiträumig absperren, alle Fahrzeuge und Zündquellen fernhalten, natürlich verdampfen lassen, Fachberater hinzuziehen.',
    ],
    firstAid: [
      'Bei Erfrierungen oder Brandverletzungen sofort Notarzt; Kleidung im Freien lange auslüften.',
    ],
    decontamination: 'Kleidung im Freien mind. 30 Min. auslüften.',
    eriReference: 'ERI-Card 2-13',
  },
  {
    unNumber: '3159',
    adrCode: '20',
    adrClass: '2',
    classificationCode: '2A',
    packingGroup: '—',
    name: 'Kältemittel R134a (1,1,1,2-Tetrafluorethan)',
    aliases: ['R134a', 'Kältemittel', 'Klimaanlage', 'Kühltransporter'],
    dangerLabels: ['2.2'],
    state: 'Verflüssigtes Gas',
    waterReaction: 'Keine gefährliche Reaktion',
    isolationRadiusM: 'Mind. 30–50 m',
    ppe: 'PA bei Brand oder Austritt in geschlossenen Räumen.',
    hazards: [
      'Schwerer als Luft (Erstickungsgefahr in Gruben/Werkstätten); flüssiges Gas verursacht Erfrierungen.',
      'Bei Kontakt mit offenen Flammen oder heißen Oberflächen entstehen giftige, ätzende Zersetzungsgase (Fluorwasserstoff)!',
    ],
    firefightingMeasures: [
      'Nicht brennbar; Behälter im Brandfall kühlen und zwingend PA tragen.',
    ],
    spillMeasures: [
      'Räume gut belüften, heiße Oberflächen und Schweißarbeiten sofort abschalten.',
    ],
    firstAid: [
      'Frische Luft, Erfrierungen versorgen, nach Brandeinwirkung ärztliche Kontrolle.',
    ],
    decontamination: 'Nicht erforderlich (nach Brand: Dekon-Stufe I).',
    eriReference: 'ERI-Card 2-08',
  },
  {
    unNumber: '1268',
    adrCode: '33',
    adrClass: '3',
    classificationCode: 'F1',
    packingGroup: 'I / II / III',
    name: 'Erdöldestillate, n.a.g. (Waschbenzin / Rohölfraktionen)',
    aliases: ['Waschbenzin', 'Testbenzin', 'Naphtha', 'Erdölprodukt'],
    dangerLabels: ['3', 'Umwelt'],
    state: 'Flüssig',
    waterReaction: 'Schwimmt auf Wasser',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung, PA, Ex-Messgerät.',
    hazards: [
      'Leicht entzündbare Flüssigkeit, explosive Dämpfe am Boden, stark wassergefährdend.',
    ],
    firefightingMeasures: [
      'Schaum oder Pulver; Behälter aus Deckung kühlen, Löschwasser zurückhalten.',
    ],
    spillMeasures: [
      'Zündquellen beseitigen, Kanalisation abdichten, mit Schaum abdecken oder Ölbindemittel einsetzen.',
    ],
    firstAid: [
      'Frische Luft, Haut waschen, kein Erbrechen herbeiführen, Rettungsdienst.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-09',
  },
  {
    unNumber: '3256',
    adrCode: '30',
    adrClass: '3',
    classificationCode: 'F2',
    packingGroup: 'III',
    name: 'Erwärmter flüssiger Stoff, entzündbar, n.a.g.',
    aliases: ['Erwärmtes Schweröl', 'Heißes Öl', 'Heißflüssig entzündbar'],
    dangerLabels: ['3'],
    state: 'Flüssig',
    waterReaction: 'Vorsicht mit Wasser / Schaum bevorzugen',
    isolationRadiusM: 'Mind. 50–100 m',
    ppe: 'Feuerschutzkleidung mit Gesichtsschutz, PA.',
    hazards: [
      'Hohe Produkttemperatur (> 100 °C) UND entzündbare Dämpfe; schwere Verbrennungs- und Überkochgefahr bei Wasserkontakt!',
    ],
    firefightingMeasures: [
      'Schaum oder Pulver; keinen Wasserstrahl direkt in heiße Flüssigkeit richten.',
    ],
    spillMeasures: [
      'Zündquellen ausschließen, eindämmen und abkühlen lassen, Kanalisation schützen.',
    ],
    firstAid: [
      'Verbrennungen sofort kühlen, nicht abreißen, Notarzt.',
    ],
    decontamination: 'Dekon-Stufe I.',
    eriReference: 'ERI-Card 3-09',
  },
];
