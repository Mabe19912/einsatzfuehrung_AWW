import { TenantConfig } from '../types';
import { AMT_ADDITIONAL_STATIONS, LOCAL_BRIGADES } from './warnowWest';

export interface TenantFireStation {
  id: string;
  tenantId: string;
  tenantName: string;
  name: string;
  shortName: string;
  stationType: 'FF' | 'BF';
  address: string;
  radioPrefix: string;
  lat: number;
  lng: number;
  keyRisks?: string[];
}

export interface SurroundingFireStation extends TenantFireStation {
  distanceKm: number;
}

const WARNOW_WEST_STATIONS: TenantFireStation[] = [
  ...LOCAL_BRIGADES.map((b) => ({
    id: `ww_${b.id}`,
    tenantId: 'amt-warnow-west',
    tenantName: 'Amt Warnow-West',
    name: b.name,
    shortName: b.shortName,
    stationType: 'FF' as const,
    address: b.stationAddress,
    radioPrefix: b.radioPrefix,
    lat: b.lat,
    lng: b.lng,
    keyRisks: b.keyRisks,
  })),
  ...AMT_ADDITIONAL_STATIONS.map((s) => ({
    id: `ww_${s.id}`,
    tenantId: 'amt-warnow-west',
    tenantName: 'Amt Warnow-West',
    name: s.name,
    shortName: s.shortName,
    stationType: 'FF' as const,
    address: s.stationAddress,
    radioPrefix: s.radioPrefix,
    lat: s.lat,
    lng: s.lng,
    keyRisks: s.keyRisks,
  })),
];

type CompactStationRow = [
  id: string,
  tenantId: string,
  tenantName: string,
  name: string,
  shortName: string,
  address: string,
  lat: number,
  lng: number,
  stationType?: 'FF' | 'BF',
  radioPrefix?: string,
];

const REGIONAL_STATION_ROWS: CompactStationRow[] = [
  // ================= AMT BAD DOBERAN-LAND =================
  ['bdl_admannshagen', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Admannshagen-Bargeshagen', 'Bargeshagen', 'Admannshäger Damm 10, 18211 Admannshagen-Bargeshagen', 54.115319, 11.993449],
  ['bdl_parkentin', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Bartenshagen-Parkentin', 'Parkentin', 'Doberaner Straße, 18209 Bartenshagen-Parkentin', 54.079421, 11.973635],
  ['bdl_rethwisch', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Börgerende-Rethwisch', 'Börgerende-Rethw.', 'Doberaner Straße, 18211 Börgerende-Rethwisch', 54.139610, 11.935292],
  ['bdl_hohenfelde', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Hohenfelde', 'Hohenfelde', 'Schwaaner Chaussee 5a, 18209 Hohenfelde', 54.082298, 11.910784],
  ['bdl_nienhagen', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Nienhagen', 'Nienhagen', 'Kliffstraße 5, 18211 Ostseebad Nienhagen', 54.161235, 11.958465],
  ['bdl_reddelich', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Reddelich', 'Reddelich', 'Suhring, 18209 Reddelich', 54.083994, 11.842952],
  ['bdl_retschow', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Retschow', 'Retschow', 'Büdnerreihe 1a, 18211 Retschow', 54.047666, 11.876553],
  ['bdl_steffenshagen', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Steffenshagen', 'Steffenshagen', 'Dorfstraße 17b, 18209 Steffenshagen', 54.104664, 11.821926],
  ['bdl_wittenbeck', 'amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'FF Wittenbeck', 'Wittenbeck', 'Kühlungsborner Straße 10, 18209 Wittenbeck', 54.1338, 11.8124],

  // ================= AMT CARBÄK =================
  ['carb_broderstorf', 'amt-carbaek', 'Amt Carbäk', 'FF Broderstorf', 'Broderstorf', 'Poststraße 14, 18184 Broderstorf', 54.081823, 12.257971],
  ['carb_poppendorf', 'amt-carbaek', 'Amt Carbäk', 'FF Poppendorf', 'Poppendorf', 'Dorfstraße 21, 18184 Poppendorf', 54.1072, 12.2995],
  ['carb_roggentin', 'amt-carbaek', 'Amt Carbäk', 'FF Roggentin', 'Roggentin', 'Kösterbecker Straße 5, 18184 Roggentin', 54.0725, 12.2036],
  ['carb_thulendorf', 'amt-carbaek', 'Amt Carbäk', 'FF Thulendorf', 'Thulendorf', 'Schulstraße 4, 18184 Thulendorf', 54.0958, 12.3134],

  // ================= AMT ROSTOCKER HEIDE =================
  ['rh_bentwisch', 'amt-rostocker-heide', 'Amt Rostocker Heide', 'FF Bentwisch', 'Bentwisch', 'Goorstorfer Straße 1, 18182 Bentwisch', 54.116074, 12.205843],
  ['rh_klein_kussewitz', 'amt-rostocker-heide', 'Amt Rostocker Heide', 'FF Klein Kussewitz', 'Kl. Kussewitz', 'Dorfstraße, 18182 Bentwisch (OT Klein Kussewitz)', 54.1165, 12.2584],
  ['rh_blankenhagen', 'amt-rostocker-heide', 'Amt Rostocker Heide', 'FF Blankenhagen', 'Blankenhagen', 'Dorfstraße 18, 18182 Blankenhagen', 54.1628, 12.3578],
  ['rh_gelbensande', 'amt-rostocker-heide', 'Amt Rostocker Heide', 'FF Gelbensande', 'Gelbensande', 'Eichenallee 22, 18182 Gelbensande', 54.2016, 12.3132],
  ['rh_moenchhagen', 'amt-rostocker-heide', 'Amt Rostocker Heide', 'FF Mönchhagen', 'Mönchhagen', 'Unterdorf 8, 18182 Mönchhagen', 54.1474, 12.2121],
  ['rh_roevershagen', 'amt-rostocker-heide', 'Amt Rostocker Heide', 'FF Rövershagen', 'Rövershagen', 'Bahnhofstraße 3, 18182 Rövershagen', 54.1731, 12.2448],

  // ================= AMT SCHWAAN =================
  ['schw_schwaan', 'amt-schwaan', 'Amt Schwaan', 'FF Schwaan', 'Schwaan', 'Rostocker Straße 106a, 18258 Schwaan', 53.948356, 12.104740],
  ['schw_letschow', 'amt-schwaan', 'Amt Schwaan', 'FF Letschow/Hof Tatschow', 'Letschow', 'Dorfstraße, 18258 Schwaan (OT Letschow)', 53.9136, 12.0628],
  ['schw_benitz', 'amt-schwaan', 'Amt Schwaan', 'FF Benitz', 'Benitz', 'Dorfstraße 1, 18258 Benitz', 53.974803, 12.101479],
  ['schw_broebberow', 'amt-schwaan', 'Amt Schwaan', 'FF Groß Grenz (Bröbberow)', 'Groß Grenz', 'Klein Grenzer Chaussee 1a, 18258 Bröbberow', 53.958043, 12.046715],
  ['schw_kassow', 'amt-schwaan', 'Amt Schwaan', 'FF Kassow', 'Kassow', 'Dorfstraße 12, 18258 Kassow', 53.8768, 12.0754],
  ['schw_rukieten', 'amt-schwaan', 'Amt Schwaan', 'FF Rukieten', 'Rukieten', 'Hauptstraße 15, 18258 Rukieten', 53.9044, 12.1382],
  ['schw_vorbeck', 'amt-schwaan', 'Amt Schwaan', 'FF Vorbeck', 'Vorbeck', 'Schwaaner Straße 9, 18258 Vorbeck', 53.9209, 12.1422],
  ['schw_wiendorf', 'amt-schwaan', 'Amt Schwaan', 'FF Wiendorf', 'Wiendorf', 'Hauptstraße 58, 18258 Wiendorf (OT Niendorf)', 53.948285, 12.151753],

  // ================= AMT BÜTZOW-LAND =================
  ['btz_buetzow', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Bützow', 'Bützow', 'Güstrower Straße 38, 18246 Bützow', 53.8482, 11.9874],
  ['btz_baumgarten', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Baumgarten', 'Baumgarten', 'Dorfstraße 28, 18246 Baumgarten', 53.8256, 11.8602],
  ['btz_katelbogen', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Katelbogen', 'Katelbogen', 'Dorfstraße, 18246 Baumgarten (OT Katelbogen)', 53.8421, 11.8364],
  ['btz_qualitz', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Qualitz', 'Qualitz', 'Dorfstraße, 18246 Baumgarten (OT Qualitz)', 53.8165, 11.8162],
  ['btz_bernitt', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Bernitt', 'Bernitt', 'Am Bahnhof 4, 18249 Bernitt', 53.9024, 11.8891],
  ['btz_goellin', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Göllin', 'Göllin', 'Dorfstraße, 18249 Bernitt (OT Göllin)', 53.8794, 11.8058],
  ['btz_moisall', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Moisall/Kurzen Trechow', 'Moisall', 'Dorfstraße, 18249 Bernitt (OT Moisall)', 53.8845, 11.8492],
  ['btz_dreetz', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Dreetz', 'Dreetz', 'Lindenstraße 6, 18249 Dreetz', 53.7975, 11.9818],
  ['btz_juergenshagen', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Jürgenshagen', 'Jürgenshagen', 'Hauptstraße 14, 18246 Jürgenshagen', 53.9478, 11.8942],
  ['btz_klein_sien', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Klein Sien', 'Klein Sien', 'Dorfstraße, 18246 Jürgenshagen (OT Klein Sien)', 53.9384, 11.8386],
  ['btz_klein_belitz', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Klein Belitz', 'Klein Belitz', 'Dorfstraße 19, 18246 Klein Belitz', 53.9344, 11.9866],
  ['btz_passin', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Passin', 'Passin', 'Dorfstraße, 18246 Klein Belitz (OT Passin)', 53.9146, 11.9442],
  ['btz_penzin', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Penzin', 'Penzin', 'Dorfstraße 8, 18249 Penzin', 53.8768, 11.9308],
  ['btz_ruehn', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Rühn', 'Rühn', 'Klosterstraße 12, 18246 Rühn', 53.8226, 11.9408],
  ['btz_steinhagen', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Steinhagen', 'Steinhagen', 'Dorfstraße 11, 18246 Steinhagen', 53.8496, 11.9114],
  ['btz_tarnow', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Tarnow', 'Tarnow', 'Hauptstraße 24, 18249 Tarnow', 53.7812, 12.0205],
  ['btz_zernin', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Zernin', 'Zernin', 'Dorfstraße, 18249 Tarnow (OT Zernin)', 53.7972, 12.0628],
  ['btz_warnow', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Warnow', 'Warnow', 'Hauptstraße 18, 18249 Warnow', 53.7768, 11.8834],
  ['btz_luebzin', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Lübzin', 'Lübzin', 'Dorfstraße, 18249 Warnow (OT Lübzin)', 53.7582, 11.9186],
  ['btz_rosenow', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Rosenow', 'Rosenow', 'Dorfstraße, 18249 Warnow (OT Rosenow)', 53.7484, 11.9588],
  ['btz_zepelin', 'amt-buetzow-land', 'Amt Bützow-Land', 'FF Zepelin-Oettelin', 'Zepelin', 'Dorfstraße 31, 18246 Zepelin', 53.8352, 12.0338],

  // ================= AMT GÜSTROW-LAND =================
  ['gl_glasewitz', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Glasewitz', 'Glasewitz', 'Dorfstraße 12, 18276 Glasewitz', 53.8148, 12.2614],
  ['gl_gross_schwiesow', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Groß Schwiesow', 'Gr. Schwiesow', 'Dorfstraße 15, 18276 Groß Schwiesow', 53.8548, 12.1196],
  ['gl_guelzow', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Gülzow', 'Gülzow', 'Schulstraße 7, 18276 Gülzow-Prüzen', 53.8196, 12.0618],
  ['gl_karcheez', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Karcheez', 'Karcheez', 'Dorfstraße, 18276 Gülzow-Prüzen (OT Karcheez)', 53.7978, 12.0914],
  ['gl_gutow', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Gutow', 'Gutow', 'Dorfstraße 20, 18276 Gutow', 53.7634, 12.1268],
  ['gl_klein_upahl', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Klein Upahl', 'Kl. Upahl', 'Dorfstraße 6, 18276 Klein Upahl', 53.7192, 12.0548],
  ['gl_kuhs', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Kuhs', 'Kuhs', 'Dorfstraße 14, 18276 Kuhs', 53.8614, 12.2386],
  ['gl_lohmen', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Lohmen', 'Lohmen', 'Dorfstraße 22, 18276 Lohmen', 53.6828, 12.0942],
  ['gl_luessow', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Lüssow/Karow', 'Lüssow', 'Dorfstraße 10, 18276 Lüssow', 53.8352, 12.1504],
  ['gl_mistorf', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Mistorf/Goldewin', 'Mistorf', 'Dorfstraße 17, 18276 Mistorf', 53.8842, 12.1778],
  ['gl_boelkow', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Bölkow (Mühl Rosin)', 'Mühl Rosin', 'Kirchstraße 4, 18276 Mühl Rosin', 53.7618, 12.1736],
  ['gl_plaaz', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Plaaz', 'Plaaz', 'Hauptstraße 11, 18276 Plaaz', 53.8354, 12.3372],
  ['gl_reimershagen', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Reimershagen', 'Reimershagen', 'Dorfstraße 9, 18276 Reimershagen', 53.6692, 12.1864],
  ['gl_sarmstorf', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Sarmstorf', 'Sarmstorf', 'Dorfstraße 18, 18276 Sarmstorf', 53.8548, 12.1968],
  ['gl_zehna', 'amt-guestrow-land', 'Amt Güstrow-Land', 'FF Zehna', 'Zehna', 'Dorfstraße 15, 18276 Zehna', 53.7112, 12.1386],

  // ================= AMT KRAKOW AM SEE =================
  ['kas_krakow', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Krakow am See', 'Krakow a. See', 'Güstrower Straße 12, 18292 Krakow am See', 53.6534, 12.2682],
  ['kas_bellin', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Bellin', 'Bellin', 'Dorfstraße, 18292 Krakow am See (OT Bellin)', 53.7168, 12.1954],
  ['kas_charlottenthal', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Charlottenthal', 'Charlottenthal', 'Dorfstraße, 18292 Krakow am See (OT Charlottenthal)', 53.6942, 12.2724],
  ['kas_dobbin', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Dobbin/Linstow', 'Dobbin-Linstow', 'Linstower Straße 8, 18292 Dobbin-Linstow', 53.6214, 12.3238],
  ['kas_hoppenrade', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Hoppenrade/Koppelow', 'Hoppenrade', 'Dorfstraße 14, 18292 Hoppenrade', 53.7294, 12.2564],
  ['kas_kuchelmiss', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Kuchelmiß', 'Kuchelmiß', 'Dorfstraße 21, 18292 Kuchelmiß', 53.6812, 12.3712],
  ['kas_lalendorf', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Lalendorf', 'Lalendorf', 'Schulstraße 4, 18279 Lalendorf', 53.7536, 12.3886],
  ['kas_gremmelin', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Gremmelin', 'Gremmelin', 'Dorfstraße, 18279 Lalendorf (OT Gremmelin)', 53.7678, 12.3182],
  ['kas_langhagen', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Langhagen', 'Langhagen', 'Dorfstraße, 18279 Lalendorf (OT Langhagen)', 53.7124, 12.3916],
  ['kas_niegleve', 'amt-krakow-am-see', 'Amt Krakow am See', 'FF Niegleve/Wattmannshagen', 'Wattmannshagen', 'Dorfstraße, 18279 Lalendorf (OT Wattmannshagen)', 53.7848, 12.4048],

  // ================= AMT LAAGE =================
  ['laage_stadt', 'amt-laage', 'Amt Laage', 'FF Stadt Laage', 'Laage', 'Breesener Straße 12, 18299 Laage', 53.9308, 12.3452],
  ['laage_diekhof', 'amt-laage', 'Amt Laage', 'FF Diekhof', 'Diekhof', 'Dorfstraße 14, 18299 Laage (OT Diekhof)', 53.8768, 12.3854],
  ['laage_kritzkow', 'amt-laage', 'Amt Laage', 'FF Kritzkow', 'Kritzkow', 'Dorfstraße 9, 18299 Laage (OT Kritzkow)', 53.9194, 12.2752],
  ['laage_liessow', 'amt-laage', 'Amt Laage', 'FF Liessow', 'Liessow', 'Dorfstraße 18, 18299 Laage (OT Liessow)', 53.9142, 12.3098],
  ['laage_dolgen', 'amt-laage', 'Amt Laage', 'FF Dolgen am See', 'Dolgen a. See', 'Dorfstraße 20, 18299 Dolgen am See', 53.9498, 12.2564],
  ['laage_hohen_sprenz', 'amt-laage', 'Amt Laage', 'FF Hohen Sprenz', 'Hohen Sprenz', 'Dorfstraße 15, 18299 Hohen Sprenz', 53.9182, 12.1996],
  ['laage_wardow', 'amt-laage', 'Amt Laage', 'FF Wardow', 'Wardow', 'Dorfstraße 11, 18299 Wardow', 53.9522, 12.4234],
  ['laage_teschow', 'amt-laage', 'Amt Laage', 'FF Teschow', 'Teschow', 'Dorfstraße, 18299 Wardow (OT Teschow)', 53.9726, 12.4422],

  // ================= AMT GNOIEN =================
  ['gno_gnoien', 'amt-gnoien', 'Amt Gnoien', 'FF Gnoien', 'Gnoien', 'Teterower Straße 14, 17179 Gnoien', 53.9682, 12.7118],
  ['gno_doelitz', 'amt-gnoien', 'Amt Gnoien', 'FF Dölitz', 'Dölitz', 'Dorfstraße, 17179 Gnoien (OT Dölitz)', 53.9454, 12.6698],
  ['gno_altkalen', 'amt-gnoien', 'Amt Gnoien', 'FF Altkalen', 'Altkalen', 'Dorfstraße 18, 17179 Altkalen', 53.9304, 12.7426],
  ['gno_kaemmerich', 'amt-gnoien', 'Amt Gnoien', 'FF Kämmerich', 'Kämmerich', 'Dorfstraße, 17179 Altkalen (OT Kämmerich)', 53.9082, 12.7124],
  ['gno_behren_luebchin', 'amt-gnoien', 'Amt Gnoien', 'FF Behren-Lübchin', 'Behren-Lübchin', 'Dorfstraße 12, 17179 Behren-Lübchin', 54.0172, 12.6624],
  ['gno_boddin', 'amt-gnoien', 'Amt Gnoien', 'FF Boddin', 'Boddin', 'Dorfstraße 10, 17179 Walkendorf (OT Boddin)', 53.9462, 12.6078],
  ['gno_dalwitz', 'amt-gnoien', 'Amt Gnoien', 'FF Dalwitz', 'Dalwitz', 'Dorfstraße, 17179 Walkendorf (OT Dalwitz)', 53.9584, 12.5672],
  ['gno_finkenthal', 'amt-gnoien', 'Amt Gnoien', 'FF Finkenthal', 'Finkenthal', 'Dorfstraße 9, 17179 Finkenthal', 53.9436, 12.7798],

  // ================= AMT MECKLENBURGISCHE SCHWEIZ =================
  ['ms_alt_suehrkow', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Alt Sührkow', 'Alt Sührkow', 'Dorfstraße 10, 17166 Alt Sührkow', 53.8064, 12.6486],
  ['ms_dahmen', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Dahmen', 'Dahmen', 'Seestraße 8, 17166 Dahmen', 53.6634, 12.5678],
  ['ms_grossen_luckow', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Großen Luckow', 'Gr. Luckow', 'Dorfstraße, 17166 Dahmen (OT Großen Luckow)', 53.6492, 12.5014],
  ['ms_dalkendorf', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Dalkendorf', 'Dalkendorf', 'Dorfstraße 11, 17166 Dalkendorf', 53.8168, 12.4876],
  ['ms_gross_roge', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Groß Roge', 'Groß Roge', 'Dorfstraße 19, 17166 Groß Roge', 53.7812, 12.4954],
  ['ms_gross_wokern', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Groß Wokern', 'Groß Wokern', 'Hauptstraße 24, 17166 Groß Wokern', 53.7498, 12.4978],
  ['ms_gross_wuestenfelde', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Groß Wüstenfelde', 'Gr. Wüstenfelde', 'Dorfstraße 15, 17168 Groß Wüstenfelde', 53.8602, 12.5672],
  ['ms_hohen_demzin', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Hohen Demzin', 'Hohen Demzin', 'Dorfstraße 12, 17166 Hohen Demzin', 53.7458, 12.5784],
  ['ms_joerdenstorf', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Jördenstorf', 'Jördenstorf', 'Hauptstraße 18, 17168 Jördenstorf', 53.8812, 12.6164],
  ['ms_lelkendorf', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Lelkendorf', 'Lelkendorf', 'Dorfstraße 14, 17168 Lelkendorf', 53.8548, 12.7254],
  ['ms_prebberede', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Prebberede', 'Prebberede', 'Dorfstraße 16, 17168 Prebberede', 53.9036, 12.4918],
  ['ms_schwiessel', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Schwiessel', 'Schwiessel', 'Dorfstraße, 17168 Prebberede (OT Schwiessel)', 53.8764, 12.4872],
  ['ms_schorssow', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Schorssow', 'Schorssow', 'Dorfstraße 9, 17166 Schorssow', 53.6884, 12.5872],
  ['ms_schwasdorf', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Schwasdorf', 'Schwasdorf', 'Dorfstraße 11, 17168 Schwasdorf', 53.8832, 12.6716],
  ['ms_sukow', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Sukow-Levitzow', 'Sukow-Levitzow', 'Dorfstraße 17, 17168 Sukow-Levitzow', 53.8482, 12.6334],
  ['ms_thuerkow', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Thürkow', 'Thürkow', 'Dorfstraße 13, 17168 Thürkow', 53.8282, 12.5624],
  ['ms_gottin', 'amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'FF Gottin (Warnkenhagen)', 'Warnkenhagen', 'Dorfstraße 8, 17168 Warnkenhagen (OT Gottin)', 53.8358, 12.4352],

  // ================= AMT NEUBUKOW-SALZHAFF =================
  ['nbs_alt_bukow', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Alt Bukow', 'Alt Bukow', 'Dorfstraße 12, 18233 Alt Bukow', 54.0008, 11.6084],
  ['nbs_pepelow', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Pepelow (Am Salzhaff)', 'Pepelow', 'Dorfstraße 8, 18233 Am Salzhaff (OT Pepelow)', 54.0278, 11.5846],
  ['nbs_rakow', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Rakow (Am Salzhaff)', 'Rakow', 'Dorfstraße 6, 18233 Am Salzhaff (OT Rakow)', 54.0418, 11.6152],
  ['nbs_bastorf', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Bastorf', 'Bastorf', 'Kühlungsborner Straße 12, 18230 Bastorf', 54.1228, 11.6934],
  ['nbs_biendorf', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Biendorf', 'Biendorf', 'Dorfstraße 14, 18230 Biendorf', 54.0736, 11.7018],
  ['nbs_westenbruegge', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Westenbrügge', 'Westenbrügge', 'Dorfstraße, 18230 Biendorf (OT Westenbrügge)', 54.0498, 11.7374],
  ['nbs_carinerland', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Carinerland', 'Carinerland', 'Dorfstraße 9, 18233 Carinerland', 53.9874, 11.7628],
  ['nbs_rerik', 'amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'FF Ostseebad Rerik', 'Rerik', 'Dünenstraße 4, 18230 Ostseebad Rerik', 54.1014, 11.6168],

  // ================= AMT TESSIN =================
  ['tes_tessin', 'amt-tessin', 'Amt Tessin', 'FF Tessin', 'Tessin', 'Karl-Marx-Straße 18, 18195 Tessin', 54.0274, 12.4668],
  ['tes_cammin', 'amt-tessin', 'Amt Tessin', 'FF Cammin', 'Cammin', 'Dorfstraße 14, 18195 Cammin', 53.9882, 12.3568],
  ['tes_gnewitz', 'amt-tessin', 'Amt Tessin', 'FF Gnewitz', 'Gnewitz', 'Dorfstraße 7, 18195 Gnewitz', 54.0718, 12.5214],
  ['tes_grammow', 'amt-tessin', 'Amt Tessin', 'FF Grammow', 'Grammow', 'Dorfstraße 9, 18195 Grammow', 54.0394, 12.6042],
  ['tes_nustrow', 'amt-tessin', 'Amt Tessin', 'FF Nustrow', 'Nustrow', 'Dorfstraße 11, 18195 Nustrow', 54.0496, 12.5564],
  ['tes_selpin', 'amt-tessin', 'Amt Tessin', 'FF Selpin', 'Selpin', 'Dorfstraße 15, 18195 Selpin', 53.9974, 12.4496],
  ['tes_stubbendorf', 'amt-tessin', 'Amt Tessin', 'FF Stubbendorf', 'Stubbendorf', 'Dorfstraße 6, 18195 Stubbendorf', 54.0604, 12.4782],
  ['tes_thelkow', 'amt-tessin', 'Amt Tessin', 'FF Thelkow', 'Thelkow', 'Dorfstraße 10, 18195 Thelkow', 54.0172, 12.5678],
  ['tes_zarnewanz', 'amt-tessin', 'Amt Tessin', 'FF Zarnewanz', 'Zarnewanz', 'Dorfstraße 8, 18195 Zarnewanz', 54.0494, 12.5012],

  // ================= AMTSFREIE STÄDTE & GEMEINDEN =================
  // Stadt Bad Doberan
  ['sbd_bad_doberan', 'stadt-bad-doberan', 'Stadt Bad Doberan', 'FF Bad Doberan', 'Bad Doberan', 'Thünenhof 2, 18209 Bad Doberan', 54.112709, 11.915172],
  ['sbd_heiligendamm', 'stadt-bad-doberan', 'Stadt Bad Doberan', 'FF Heiligendamm', 'Heiligendamm', 'Kühlungsborner Straße 6, 18209 Bad Doberan (OT Heiligendamm)', 54.1424, 11.8456],

  // Gemeinde Dummerstorf
  ['dum_dummerstorf', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Dummerstorf', 'Dummerstorf', 'Schmiedeweg 4b, 18196 Dummerstorf', 54.016590, 12.227061],
  ['dum_damm', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Damm/Reez', 'Damm/Reez', 'Dorfstraße, 18196 Dummerstorf (OT Damm)', 53.9728, 12.1782],
  ['dum_goeldenitz', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Göldenitz', 'Göldenitz', 'Dorfstraße, 18196 Dummerstorf (OT Göldenitz)', 53.9636, 12.2264],
  ['dum_gross_potrems', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Groß Potrems', 'Gr. Potrems', 'Dorfstraße, 18196 Dummerstorf (OT Groß Potrems)', 53.9872, 12.2664],
  ['dum_kavelstorf', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Kavelstorf', 'Kavelstorf', 'Kreuzweg, 18196 Dummerstorf (OT Kavelstorf)', 54.008714, 12.194257],
  ['dum_kessin', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Kessin', 'Kessin', 'Neubrandenburger Straße 40b, 18196 Dummerstorf (OT Kessin)', 54.061267, 12.180107],
  ['dum_lieblingshof', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Lieblingshof', 'Lieblingshof', 'Dorfstraße, 18196 Dummerstorf (OT Lieblingshof)', 54.0274, 12.2752],
  ['dum_petschow', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Petschow', 'Petschow', 'Dorfstraße, 18196 Dummerstorf (OT Petschow)', 54.0342, 12.3136],
  ['dum_prisannewitz', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Prisannewitz', 'Prisannewitz', 'Dorfstraße, 18196 Dummerstorf (OT Prisannewitz)', 53.9886, 12.2014],
  ['dum_schlage', 'gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'FF Schlage/Pankelow', 'Schlage', 'Dorfstraße, 18196 Dummerstorf (OT Schlage)', 54.0378, 12.2384],

  // Ostseeheilbad Graal-Müritz
  ['gm_graal_mueritz', 'gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'FF Graal-Müritz', 'Graal-Müritz', 'Kurstraße 3, 18181 Graal-Müritz', 54.2534, 12.2386],

  // Barlachstadt Güstrow
  ['gst_guestrow', 'stadt-guestrow', 'Barlachstadt Güstrow', 'FF Barlachstadt Güstrow', 'Güstrow', 'Rostocker Chaussee 42, 18273 Güstrow', 53.8012, 12.1774],

  // Stadt Kröpelin
  ['krp_kroepelin', 'stadt-kroepelin', 'Stadt Kröpelin', 'FF Kröpelin', 'Kröpelin', 'Schulstraße 4, 18236 Kröpelin', 54.0716, 11.7972],
  ['krp_altenhagen', 'stadt-kroepelin', 'Stadt Kröpelin', 'FF Altenhagen', 'Altenhagen', 'Dorfstraße, 18236 Kröpelin (OT Altenhagen)', 54.0324, 11.8056],
  ['krp_diedrichshagen', 'stadt-kroepelin', 'Stadt Kröpelin', 'FF Diedrichshagen', 'Diedrichshagen', 'Dorfstraße, 18236 Kröpelin (OT Diedrichshagen)', 54.1018, 11.7684],
  ['krp_jennewitz', 'stadt-kroepelin', 'Stadt Kröpelin', 'FF Jennewitz', 'Jennewitz', 'Dorfstraße, 18236 Kröpelin (OT Jennewitz)', 54.1042, 11.7418],

  // Ostseebad Kühlungsborn
  ['kue_ost', 'stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'FF Kühlungsborn Ost', 'Kühlungsborn O.', 'Neue Reihe 38, 18225 Kühlungsborn', 54.1496, 11.7648],
  ['kue_west', 'stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'FF Kühlungsborn West', 'Kühlungsborn W.', 'Hermannstraße 32, 18225 Kühlungsborn', 54.1518, 11.7274],

  // Stadt Neubukow
  ['nbk_neubukow', 'stadt-neubukow', 'Stadt Neubukow', 'FF Neubukow', 'Neubukow', 'Am Mühlentor 5, 18233 Neubukow', 54.0324, 11.6712],

  // Gemeinde Sanitz
  ['san_sanitz', 'gemeinde-sanitz', 'Gemeinde Sanitz', 'FF Sanitz', 'Sanitz', 'Rostocker Straße 21, 18190 Sanitz', 54.0794, 12.3852],
  ['san_gross_luesewitz', 'gemeinde-sanitz', 'Gemeinde Sanitz', 'FF Groß Lüsewitz', 'Gr. Lüsewitz', 'Lindenstraße 8, 18190 Sanitz (OT Groß Lüsewitz)', 54.0738, 12.3292],
  ['san_gubkow', 'gemeinde-sanitz', 'Gemeinde Sanitz', 'FF Gubkow', 'Gubkow', 'Dorfstraße 14, 18190 Sanitz (OT Gubkow)', 54.0412, 12.3824],
  ['san_reppelin', 'gemeinde-sanitz', 'Gemeinde Sanitz', 'FF Reppelin', 'Reppelin', 'Dorfstraße 9, 18190 Sanitz (OT Reppelin)', 54.0886, 12.4396],
  ['san_teutendorf', 'gemeinde-sanitz', 'Gemeinde Sanitz', 'FF Teutendorf', 'Teutendorf', 'Dorfstraße 6, 18190 Sanitz (OT Teutendorf)', 54.1048, 12.3924],
  ['san_vietow', 'gemeinde-sanitz', 'Gemeinde Sanitz', 'FF Vietow', 'Vietow', 'Dorfstraße 11, 18190 Sanitz (OT Vietow)', 54.0518, 12.4112],

  // Gemeinde Satow
  ['sat_satow', 'gemeinde-satow', 'Gemeinde Satow', 'FF Satow', 'Satow', 'Am Eickboom 2, 18239 Satow', 53.990452, 11.886580],
  ['sat_boelkow', 'gemeinde-satow', 'Gemeinde Satow', 'FF Bölkow', 'Bölkow', 'Ahornallee 11, 18239 Satow (OT Bölkow)', 54.008466, 11.992456],
  ['sat_hanstorf', 'gemeinde-satow', 'Gemeinde Satow', 'FF Hanstorf', 'Hanstorf', 'An der Feuerwehr, 18239 Satow (OT Hanstorf)', 54.043122, 11.949216],
  ['sat_heiligenhagen', 'gemeinde-satow', 'Gemeinde Satow', 'FF Heiligenhagen', 'Heiligenhagen', 'Heiligenhäger Straße, 18239 Satow (OT Heiligenhagen)', 54.007926, 11.934561],
  ['sat_radegast', 'gemeinde-satow', 'Gemeinde Satow', 'FF Radegast', 'Radegast', 'An der Eiche, 18239 Satow (OT Radegast)', 53.966868, 11.851153],
  ['sat_reinshagen', 'gemeinde-satow', 'Gemeinde Satow', 'FF Reinshagen', 'Reinshagen', 'Dorfstraße, 18239 Satow (OT Reinshagen)', 54.029727, 11.916448],

  // Stadt Teterow
  ['tet_teterow', 'stadt-teterow', 'Stadt Teterow', 'FF Teterow', 'Teterow', 'Bahnhofstraße 24, 17166 Teterow', 53.7746, 12.5754],

  // ================= HANSE- UND UNIVERSITÄTSSTADT ROSTOCK =================
  ['hro_bf1', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'Berufsfeuerwehr Rostock – Feuer- und Rettungswache 1', 'BF Rostock W1', 'Erich-Schlesinger-Straße 24, 18059 Rostock (Südstadt)', 54.078255, 12.117206, 'BF', 'Florian Rostock'],
  ['hro_bf2', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'Berufsfeuerwehr Rostock – Feuerwache 2', 'BF Rostock W2', 'Ostseeallee 44, 18107 Rostock (Lütten Klein)', 54.138525, 12.042673, 'BF', 'Florian Rostock'],
  ['hro_bf3', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'Berufsfeuerwehr Rostock – Feuer- und Rettungswache 3', 'BF Rostock W3', 'Dierkower Allee 1, 18146 Rostock (Dierkow)', 54.112378, 12.166947, 'BF', 'Florian Rostock'],
  ['hro_warnemuende', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'FF Rostock-Warnemünde', 'Warnemünde', 'Wiesenweg 11b, 18119 Rostock (Warnemünde)', 54.173256, 12.076763],
  ['hro_gross_klein', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'FF Rostock-Groß Klein', 'Groß Klein', 'Warnowenn 1, 18109 Rostock (Groß Klein)', 54.154449, 12.092247],
  ['hro_gehlsdorf', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'FF Rostock-Gehlsdorf', 'Gehlsdorf', 'Drostenstraße 1c, 18147 Rostock (Gehlsdorf)', 54.103225, 12.117447],
  ['hro_markgrafenheide', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'FF Rostock-Markgrafenheide', 'Markgrafenheide', 'Warnemünder Straße 4, 18146 Rostock (Markgrafenheide)', 54.1942, 12.1526],
  ['hro_hinrichshagen', 'stadt-rostock', 'Hanse- und Universitätsstadt Rostock', 'FF Rostock-Hinrichshagen', 'Hinrichshagen', 'Heideweg 1, 18146 Rostock (Hinrichshagen)', 54.1748, 12.1928],

  // ================= NACHBARKREISE (GRENZNAHE WEHREN FÜR 15-KM-UMKREIS) =================
  // Landkreis Vorpommern-Rügen
  ['vr_ribnitz', 'external-lk-vr', 'Landkreis Vorpommern-Rügen', 'FF Ribnitz-Damgarten', 'Ribnitz-Damg.', 'Am Bleicherberg 1, 18311 Ribnitz-Damgarten', 54.2448, 12.4292, 'FF', 'Florian Vorpommern-Rügen'],
  ['vr_marlow', 'external-lk-vr', 'Landkreis Vorpommern-Rügen', 'FF Marlow', 'Marlow', 'Carl-Kossow-Straße 18, 18337 Marlow', 54.1558, 12.5674, 'FF', 'Florian Vorpommern-Rügen'],
  ['vr_bad_suelze', 'external-lk-vr', 'Landkreis Vorpommern-Rügen', 'FF Bad Sülze', 'Bad Sülze', 'Bahnhofstraße 12, 18334 Bad Sülze', 54.1086, 12.6624, 'FF', 'Florian Vorpommern-Rügen'],
  ['vr_tribsees', 'external-lk-vr', 'Landkreis Vorpommern-Rügen', 'FF Tribsees', 'Tribsees', 'Neue Straße 8, 18465 Tribsees', 54.0956, 12.7574, 'FF', 'Florian Vorpommern-Rügen'],

  // Landkreis Mecklenburgische Seenplatte
  ['mse_dargun', 'external-lk-mse', 'Landkreis Meckl. Seenplatte', 'FF Dargun', 'Dargun', 'Röknitzer Straße 6, 17159 Dargun', 53.8938, 12.8452, 'FF', 'Florian Meckl. Seenplatte'],
  ['mse_neukalen', 'external-lk-mse', 'Landkreis Meckl. Seenplatte', 'FF Neukalen', 'Neukalen', 'Rektorstraße 8, 17154 Neukalen', 53.8224, 12.7896, 'FF', 'Florian Meckl. Seenplatte'],
  ['mse_malchin', 'external-lk-mse', 'Landkreis Meckl. Seenplatte', 'FF Malchin', 'Malchin', 'Basedower Straße 16, 17139 Malchin', 53.7396, 12.7628, 'FF', 'Florian Meckl. Seenplatte'],
  ['mse_basedow', 'external-lk-mse', 'Landkreis Meckl. Seenplatte', 'FF Basedow', 'Basedow', 'Dorfstraße 10, 17139 Basedow', 53.6974, 12.6812, 'FF', 'Florian Meckl. Seenplatte'],
  ['mse_vollrathsruhe', 'external-lk-mse', 'Landkreis Meckl. Seenplatte', 'FF Vollrathsruhe', 'Vollrathsruhe', 'Dorfstraße 14, 17194 Vollrathsruhe', 53.6352, 12.4876, 'FF', 'Florian Meckl. Seenplatte'],
  ['mse_moltzow', 'external-lk-mse', 'Landkreis Meckl. Seenplatte', 'FF Moltzow', 'Moltzow', 'Dorfstraße 8, 17194 Moltzow', 53.6286, 12.5678, 'FF', 'Florian Meckl. Seenplatte'],

  // Landkreis Ludwigslust-Parchim
  ['lup_goldberg', 'external-lk-lup', 'Landkreis Ludwigslust-Parchim', 'FF Goldberg', 'Goldberg', 'Lange Straße 42, 19399 Goldberg', 53.5846, 12.0852, 'FF', 'Florian LUP'],
  ['lup_dobbertin', 'external-lk-lup', 'Landkreis Ludwigslust-Parchim', 'FF Dobbertin', 'Dobbertin', 'Straße der Jugend 6, 19399 Dobbertin', 53.6334, 12.0736, 'FF', 'Florian LUP'],
  ['lup_sternberg', 'external-lk-lup', 'Landkreis Ludwigslust-Parchim', 'FF Sternberg', 'Sternberg', 'Kütiner Straße 4, 19406 Sternberg', 53.7118, 11.8256, 'FF', 'Florian LUP'],
  ['lup_brueel', 'external-lk-lup', 'Landkreis Ludwigslust-Parchim', 'FF Brüel', 'Brüel', 'Schweriner Straße 14, 19412 Brüel', 53.7352, 11.7168, 'FF', 'Florian LUP'],

  // Landkreis Nordwestmecklenburg
  ['nwm_warin', 'external-lk-nwm', 'Landkreis Nordwestmecklenburg', 'FF Warin', 'Warin', 'Am Markt 8, 19417 Warin', 53.8024, 11.7072, 'FF', 'Florian NWM'],
  ['nwm_neukloster', 'external-lk-nwm', 'Landkreis Nordwestmecklenburg', 'FF Neukloster', 'Neukloster', 'August-Bebel-Allee 12, 23992 Neukloster', 53.8648, 11.6852, 'FF', 'Florian NWM'],
  ['nwm_glasin', 'external-lk-nwm', 'Landkreis Nordwestmecklenburg', 'FF Glasin', 'Glasin', 'Dorfstraße 11, 23992 Glasin', 53.9224, 11.7376, 'FF', 'Florian NWM'],
  ['nwm_neuburg', 'external-lk-nwm', 'Landkreis Nordwestmecklenburg', 'FF Neuburg', 'Neuburg', 'Hauptstraße 18, 23974 Neuburg', 53.9512, 11.5846, 'FF', 'Florian NWM'],
  ['nwm_blowatz', 'external-lk-nwm', 'Landkreis Nordwestmecklenburg', 'FF Blowatz', 'Blowatz', 'Dorfstraße 9, 23974 Blowatz', 53.9776, 11.5318, 'FF', 'Florian NWM'],
  ['nwm_poel', 'external-lk-nwm', 'Landkreis Nordwestmecklenburg', 'FF Insel Poel', 'Insel Poel', 'Wismarsche Straße 6, 23999 Insel Poel', 53.9946, 11.4382, 'FF', 'Florian NWM'],
];

export const ALL_FIRE_STATIONS: TenantFireStation[] = [
  ...WARNOW_WEST_STATIONS,
  ...REGIONAL_STATION_ROWS.map(
    ([id, tenantId, tenantName, name, shortName, address, lat, lng, stationType, radioPrefix]) => ({
      id,
      tenantId,
      tenantName,
      name,
      shortName,
      stationType: stationType || 'FF',
      address,
      radioPrefix: radioPrefix || 'Florian Rostock',
      lat,
      lng,
    })
  ),
];

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Returns:
 * - ownStations: all fire stations belonging to the active Amt / amtsfreie Stadt / amtsfreie Gemeinde (BLUE)
 * - surroundingStations: all neighboring fire stations within radiusKm (default 15 km) of any own station (RED)
 */
export function getStationsForTenant(
  tenant: Pick<TenantConfig, 'id' | 'centerLat' | 'centerLng'>,
  radiusKm = 15
): {
  ownStations: TenantFireStation[];
  surroundingStations: SurroundingFireStation[];
} {
  const ownStations = ALL_FIRE_STATIONS.filter((st) => st.tenantId === tenant.id);
  const referencePoints =
    ownStations.length > 0
      ? ownStations.map((st) => ({ lat: st.lat, lng: st.lng }))
      : [{ lat: tenant.centerLat, lng: tenant.centerLng }];

  const surroundingStations: SurroundingFireStation[] = [];

  for (const st of ALL_FIRE_STATIONS) {
    if (st.tenantId === tenant.id) continue;
    let minDist = Infinity;
    for (const ref of referencePoints) {
      const d = haversineDistanceKm(ref.lat, ref.lng, st.lat, st.lng);
      if (d < minDist) minDist = d;
    }
    if (minDist <= radiusKm) {
      surroundingStations.push({
        ...st,
        distanceKm: Number(minDist.toFixed(1)),
      });
    }
  }

  surroundingStations.sort((a, b) => a.distanceKm - b.distanceKm);

  return { ownStations, surroundingStations };
}
